/**
 * VCL OFFLINE EVENT QUEUE — IndexedDB-backed, pure browser API, no deps.
 *
 * Guarantees (per the VCL spec):
 *  - Events are NEVER silently discarded. Failed syncs move the event to
 *    "failed" and it stays on disk until a successful retry or manual removal.
 *  - Strict FIFO order for sync (sequential, per match).
 *  - Every event has a unique eventId (UUID) and a monotonically increasing
 *    local seq per match for deterministic ordering.
 */

const DB_NAME = "vcl-offline";
const STORE = "events";
const VERSION = 1;

let dbPromise = null;

function openDB() {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB unavailable"));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: "eventId" });
          store.createIndex("byMatchStatusSeq", ["matchId", "status", "seq"]);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(store, mode) {
  return openDB().then((db) => db.transaction(store, mode).objectStore(store));
}

function wrap(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Queue a scoring event for a match. seq is assigned locally, monotonic. */
export async function enqueue(matchId, event) {
  if (!event?.eventId) throw new Error("event.eventId required");
  const last = await lastSeq(matchId);
  const record = {
    ...event,
    matchId,
    seq: last + 1,
    createdAt: Date.now(),
    status: "pending", // pending | syncing | synced | failed
    attempts: 0,
  };
  const store = await tx(STORE, "readwrite");
  await wrap(store.put(record));
  return record;
}

async function lastSeq(matchId) {
  const all = await allForMatch(matchId);
  return all.reduce((m, r) => Math.max(m, r.seq), 0);
}

export async function allForMatch(matchId) {
  const store = await tx(STORE, "readonly");
  const all = await wrap(store.getAll());
  return all
    .filter((r) => r.matchId === matchId)
    .sort((a, b) => a.seq - b.seq);
}

/** Next batch to sync: pending first, then failed (FIFO by seq). */
export async function dueForSync(matchId) {
  const all = await allForMatch(matchId);
  return all.filter((r) => r.status === "pending" || r.status === "failed");
}

export async function markSyncing(eventId) {
  const store = await tx(STORE, "readwrite");
  const rec = await wrap(store.get(eventId));
  if (rec) {
    rec.status = "syncing";
    await wrap(store.put(rec));
  }
}

export async function markSynced(eventId) {
  const store = await tx(STORE, "readwrite");
  const rec = await wrap(store.get(eventId));
  if (rec) {
    rec.status = "synced";
    rec.syncedAt = Date.now();
    await wrap(store.put(rec));
  }
}

export async function markFailed(eventId, error) {
  const store = await tx(STORE, "readwrite");
  const rec = await wrap(store.get(eventId));
  if (rec) {
    rec.status = "failed";
    rec.attempts += 1;
    rec.lastError = String(error?.message || error || "unknown");
    await wrap(store.put(rec));
  }
}

/**
 * Remove a local event by id. Only safe for UNSYNCED events (undo of a
 * local mistake before sync). Synced events are immutable history —
 * corrections must go through the audit-preserving corrections API.
 */
export async function deleteUnsynced(eventId) {
  const store = await tx(STORE, "readwrite");
  const rec = await wrap(store.get(eventId));
  if (rec && rec.status !== "synced" && rec.status !== "syncing") {
    await wrap(store.delete(eventId));
    return true;
  }
  return false;
}

/** Prune synced records older than `days` — pending/failed are NEVER pruned. */
export async function pruneSynced(days = 7) {
  const cutoff = Date.now() - days * 86_400_000;
  const store = await tx(STORE, "readwrite");
  const all = await wrap(store.getAll());
  let n = 0;
  for (const rec of all) {
    if (rec.status === "synced" && rec.syncedAt < cutoff) {
      store.delete(rec.eventId);
      n += 1;
    }
  }
  return n;
}

/** Local event log for engine folding (ordered by seq). */
export async function localEvents(matchId) {
  return (await allForMatch(matchId)).map((r) => ({
    type: r.type,
    runs: r.runs, extra: r.extra, extraRuns: r.extraRuns, penalty: r.penalty,
    wicket: r.wicket, endInnings: r.endInnings,
    bowlerId: r.bowlerId, strikerId: r.strikerId, nonStrikerId: r.nonStrikerId,
    battingTeamId: r.battingTeamId, bowlingTeamId: r.bowlingTeamId, battingOrder: r.battingOrder,
    overs: r.overs,
    eventId: r.eventId, seq: r.seq,
  }));
}

export async function counts(matchId) {
  const all = await allForMatch(matchId);
  const c = { pending: 0, syncing: 0, synced: 0, failed: 0, total: all.length };
  for (const r of all) c[r.status] += 1;
  return c;
}
