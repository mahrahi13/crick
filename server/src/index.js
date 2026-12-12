import express from "express";
import cors from "cors";
import admin from "firebase-admin";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import {
  requireAuth, requireRole, idempotency, rateLimit,
} from "./middleware.js";

/**
 * VCL Cloud Run backend.
 *
 * Credentials: Application Default Credentials only (Cloud Run service
 * identity). A GOOGLE_APPLICATION_CREDENTIALS service-account file may be
 * used for local development. NO private keys are ever committed.
 */
const app = express();

app.locals.admin = admin;

// Try ADC. If not available (e.g. running outside GCP without a key), the API
// routes fail closed with 503 — the React frontend keeps working via the
// Firebase client SDK; only server-validated endpoints are unavailable.
let firebaseReady = false;
try {
  admin.initializeApp({ credential: admin.credential.applicationDefault() });
  firebaseReady = true;
} catch (err) {
  console.error("[vcl-backend] Firebase Admin init failed:", err?.message);
}

app.use(cors());
app.use(express.json({ limit: "256kb" }));

// Structured request log
app.use((req, _res, next) => {
  if (req.path !== "/health") {
    console.log(JSON.stringify({ t: new Date().toISOString(), method: req.method, path: req.path }));
  }
  next();
});

const guard = [firebaseReady ? (req, res, next) => next() : unavailable, requireAuth];

function unavailable(_req, res) {
  res.status(503).json({
    error: "backend_firebase_unavailable",
    hint: "Run on Cloud Run with a service identity, or set GOOGLE_APPLICATION_CREDENTIALS locally.",
  });
}

/* ---------------- health ---------------- */
app.get("/health", (_req, res) => {
  res.status(200).json({ ok: true, service: "vcl-backend", firebase: firebaseReady, ts: new Date().toISOString() });
});

/* ---------------- auth verification ---------------- */
app.post("/api/auth/verify", ...guard, (req, res) => {
  res.json({ ok: true, uid: req.user.uid, email: req.user.email, role: req.user.role });
});

/* ---------------- match management ---------------- */
const MATCH_FIELDS = {
  title: "string", tournamentId: "string?", teamA: "object?", teamB: "object?",
  venue: "string", matchDate: "string", overs: "number", ballType: "string",
  format: "string", playersPerTeam: "number",
};

app.post("/api/matches", ...guard, requireRole("ADMIN"), rateLimit({ max: 20 }), async (req, res) => {
  const b = req.body || {};
  const errors = [];
  for (const [field, spec] of Object.entries(MATCH_FIELDS)) {
    const type = spec.replace("?", "");
    if (spec.endsWith("?")) continue; // optional for now, tightened in Phase 3
    if (b[field] === undefined) errors.push(`${field}_required`);
    else if (type === "number" && typeof b[field] !== "number") errors.push(`${field}_must_be_number`);
    else if (type === "string" && typeof b[field] !== "string") errors.push(`${field}_must_be_string`);
  }
  if (errors.length) return res.status(400).json({ error: "validation_failed", errors });

  const db = getFirestore();
  const matchId = b.matchId || db.collection("matches").doc().id;
  await db.collection("matches").doc(matchId).set(
    {
      ...b,
      id: matchId,
      status: "scheduled",
      scorerIds: b.scorerIds || [],
      createdBy: req.user.uid,
      createdAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
  await db.collection("activity_logs").add({
    actorUid: req.user.uid, actorEmail: req.user.email,
    action: "MATCH_CREATED", target: matchId, createdAt: FieldValue.serverTimestamp(),
  });
  res.status(201).json({ ok: true, matchId });
});

/* ---------------- scoring events (idempotent) ---------------- */
app.post("/api/matches/:matchId/scoring-events", ...guard, requireRole("ADMIN", "SCORER"), rateLimit({ max: 300 }), (req, _res, next) => {
  req.body = { ...req.body, matchId: req.params.matchId };
  next(); // fall through to the idempotency middleware, then the handler
}, idempotency, async (req, res) => {
  const db = getFirestore();
  const { matchId, eventId, delivery, clientSeq } = req.body;
  if (!delivery || typeof delivery !== "object") {
    return res.status(400).json({ error: "delivery_object_required" });
  }
  const matchRef = db.collection("matches").doc(matchId);

  // Permission check: scorer must be assigned to this match.
  const matchSnap = await matchRef.get();
  if (!matchSnap.exists) return res.status(404).json({ error: "match_not_found" });
  if (req.user.role === "SCORER" && !(matchSnap.data().scorerIds || []).includes(req.user.uid)) {
    return res.status(403).json({ error: "scorer_not_assigned" });
  }

  // Delivery docs are stored FLAT (same shape the offline-first client
  // writes via the Firestore SDK) so every reader — overlay, public live
  // pages, standings fold — reads one consistent schema.
  await db.runTransaction(async (tx) => {
    tx.set(matchRef.collection("deliveries").doc(eventId), {
      ...delivery,
      eventId,
      clientSeq: typeof clientSeq === "number" ? clientSeq : null,
      actorUid: req.user.uid,
      receivedAt: FieldValue.serverTimestamp(),
    });
    tx.set(matchRef.collection("events").doc(eventId), {
      status: "APPLIED",
      appliedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
  });

  res.status(201).json({ ok: true, eventId, duplicate: false });
});

/* ---------------- scoring corrections (audit-preserving) ---------------- */
app.post("/api/matches/:matchId/corrections", ...guard, requireRole("ADMIN", "SCORER"), rateLimit({ max: 60 }), async (req, res) => {
  const db = getFirestore();
  const { eventId, correction, reason } = req.body || {};
  if (!eventId || !correction) {
    return res.status(400).json({ error: "eventId_and_correction_required" });
  }
  const matchRef = db.collection("matches").doc(req.params.matchId);
  const matchSnap = await matchRef.get();
  if (!matchSnap.exists) return res.status(404).json({ error: "match_not_found" });
  if (req.user.role === "SCORER" && !(matchSnap.data().scorerIds || []).includes(req.user.uid)) {
    return res.status(403).json({ error: "scorer_not_assigned" });
  }
  // Corrections never delete history: append a correction event and mark original.
  await db.runTransaction(async (tx) => {
    const corrId = matchRef.collection("events").doc().id;
    tx.set(matchRef.collection("events").doc(corrId), {
      type: "CORRECTION", correctsEventId: eventId, correction, reason: reason || null,
      actorUid: req.user.uid, actorEmail: req.user.email,
      createdAt: FieldValue.serverTimestamp(),
    });
    tx.set(matchRef.collection("events").doc(eventId), { status: "CORRECTED" }, { merge: true });
  });
  await db.collection("activity_logs").add({
    actorUid: req.user.uid, actorEmail: req.user.email,
    action: "SCORING_CORRECTION", target: eventId, createdAt: FieldValue.serverTimestamp(),
  });
  res.status(201).json({ ok: true });
});

/* ---------------- tournament management ---------------- */
app.post("/api/tournaments", ...guard, requireRole("ADMIN"), rateLimit({ max: 20 }), async (req, res) => {
  const db = getFirestore();
  const b = req.body || {};
  if (!b.name || typeof b.name !== "string") return res.status(400).json({ error: "name_required" });
  const ref = db.collection("tournaments").doc();
  await ref.set({
    ...b,
    id: ref.id,
    createdBy: req.user.uid,
    createdAt: FieldValue.serverTimestamp(),
  });
  res.status(201).json({ ok: true, tournamentId: ref.id });
});

/* ---------------- 404 + error handling ---------------- */
app.use((_req, res) => res.status(404).json({ error: "not_found" }));

app.use((err, _req, res, _next) => {
  console.error("[vcl-backend] unhandled:", err?.message);
  res.status(500).json({ error: "internal_error" });
});

/* ---------------- start + graceful shutdown ---------------- */
const port = process.env.PORT || 8080;
const server = app.listen(port, () => {
  console.log(`[vcl-backend] listening on port ${port} (firebase: ${firebaseReady})`);
});

for (const sig of ["SIGTERM", "SIGINT"]) {
  process.on(sig, () => {
    console.log(`[vcl-backend] ${sig} received, shutting down gracefully`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
