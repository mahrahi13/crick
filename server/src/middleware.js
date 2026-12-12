import { getFirestore, FieldValue } from "firebase-admin/firestore";

// Lazy: the Firestore instance can only be obtained AFTER initializeApp()
// runs in index.js, so never touch it at module load time.
const db = () => getFirestore();

/** Verify a Firebase ID token and attach { uid, email, role }. */
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: "missing_bearer_token" });
  }
  try {
    const decoded = await req.app.locals.admin.auth().verifyIdToken(token);
    const userSnap = await db().collection("users").doc(decoded.uid).get();
    const role = userSnap.exists ? userSnap.data().role || "VIEWER" : null;
    req.user = {
      uid: decoded.uid,
      email: decoded.email || null,
      role,
    };
    return next();
  } catch (err) {
    if (err?.code === "auth/id-token-expired") {
      return res.status(401).json({ error: "token_expired" });
    }
    return res.status(401).json({ error: "invalid_token" });
  }
}

/** Role-based authorization guard. */
export function requireRole(...allowed) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "unauthenticated" });
    if (!req.user.role) {
      return res.status(403).json({ error: "no_role_document", hint: "Run scripts/seedFirstAdmin.js" });
    }
    if (!allowed.includes(req.user.role)) {
      return res.status(403).json({ error: "forbidden", required: allowed });
    }
    return next();
  };
}

/**
 * Server-side idempotency: reject duplicate scoring event submissions.
 * An event with the same eventId for a match may only be applied once.
 */
export async function idempotency(req, res, next) {
  const { eventId, matchId } = req.body || {};
  if (!eventId || !matchId) {
    return res.status(400).json({ error: "eventId_and_matchId_required" });
  }
  const ref = db()
    .collection("matches")
    .doc(matchId)
    .collection("events")
    .doc(eventId);
  try {
    const applied = await db().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) return true;
      tx.set(ref, {
        eventId,
        type: req.body.type || "SCORING_EVENT",
        actorUid: req.user.uid,
        actorEmail: req.user.email,
        receivedAt: FieldValue.serverTimestamp(),
      });
      return false;
    });
    if (applied) {
      return res.status(200).json({ ok: true, duplicate: true, eventId });
    }
    return next();
  } catch (err) {
    return res.status(409).json({ error: "idempotency_conflict", detail: err?.message });
  }
}

/** Very small in-memory fixed-window rate limiter (per Cloud Run instance). */
const windows = new Map();
const WINDOW_TTL_MS = 10 * 60_000; // evict stale windows to bound memory

export function rateLimit({ windowMs = 10_000, max = 60 } = {}) {
  return (req, res, next) => {
    const key = req.user?.uid || req.ip;
    const now = Date.now();
    if (windows.size > 5_000) {
      for (const [k, w] of windows) {
        if (now - w.start > WINDOW_TTL_MS) windows.delete(k);
      }
    }
    const win = windows.get(key);
    if (!win || now - win.start > windowMs) {
      windows.set(key, { start: now, count: 1 });
      return next();
    }
    win.count += 1;
    if (win.count > max) {
      return res.status(429).json({ error: "rate_limited" });
    }
    return next();
  };
}
