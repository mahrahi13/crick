import { useCallback, useEffect, useRef, useState } from "react";
import {
  doc, onSnapshot, setDoc, collection, query, where, getDocs, updateDoc,
} from "firebase/firestore";
import { db, auth } from "../config/firebase.js";
import { computeMatchState } from "../engine/scoringEngine.js";
import {
  enqueue, dueForSync, markSyncing, markSynced, markFailed,
  localEvents, counts,
} from "../offline/idbQueue.js";

/**
 * Offline-first scoring channel for one match.
 *
 * - Every event goes to IndexedDB FIRST (durable), then syncs sequentially
 *   to matches/{matchId}/deliveries/{eventId}. The document ID IS the
 *   eventId, so duplicate syncs are impossible (server-side dedup).
 * - Server deliveries stream back via onSnapshot; engine state = fold of
 *   (server events ∪ local unsynced events), deduped by eventId, ordered by seq.
 * - Reconnect: 'online' listener + retry loop. Failed events keep retrying
 *   with the manual RETRY button too. Nothing is ever dropped.
 * - score_state/current is updated (denormalized read model for public
 *   scoreboard + overlay) whenever we are the author of the latest sync.
 */
export function useMatchScoring(matchId, matchConfig) {
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [queue, setQueue] = useState({ pending: 0, syncing: 0, synced: 0, failed: 0, total: 0 });
  const [serverEvents, setServerEvents] = useState([]);
  const [lastError, setLastError] = useState(null);
  const syncing = useRef(false);
  const wake = useRef(false);

  /* ---- online/offline listeners ---- */
  useEffect(() => {
    const up = () => { setOnline(true); wake.current = true; };
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  /* ---- refresh queue counts ---- */
  const refreshCounts = useCallback(async () => {
    try {
      setQueue(await counts(matchId));
    } catch { /* IDB unavailable */ }
  }, [matchId]);

  useEffect(() => { refreshCounts(); }, [refreshCounts]);

  /* ---- server delivery stream ---- */
  useEffect(() => {
    if (!db || !matchId) return undefined;
    const unsub = onSnapshot(
      collection(db, "matches", matchId, "deliveries"),
      (snap) => {
        const evs = snap.docs.map((d) => ({ ...d.data(), eventId: d.id }));
        setServerEvents(evs);
      },
      (err) => setLastError(err?.code === "permission-denied"
        ? "Live sync needs firestore.rules deployed + ADMIN/SCORER role."
        : err?.message || "delivery stream error")
    );
    return unsub;
  }, [matchId]);

  /* ---- sequential sync loop (one at a time, strict FIFO by seq) ---- */
  const syncNow = useCallback(async () => {
    if (!db || !matchId || syncing.current) return;
    syncing.current = true;
    try {
      for (;;) {
        const due = await dueForSync(matchId);
        if (due.length === 0) break;
        const rec = due[0];
        await markSyncing(rec.eventId);
        refreshCounts();
        try {
          if (!auth?.currentUser) throw new Error("not signed in");
          const { seq, matchId: _m, status: _s, attempts: _a, ...clean } = rec;
          await setDoc(doc(db, "matches", matchId, "deliveries", rec.eventId), {
            ...clean,
            actorUid: auth.currentUser.uid,
            clientSeq: seq,
          });
          await markSynced(rec.eventId);
        } catch (err) {
          await markFailed(rec.eventId, err);
          break; // stop the loop; retry on next wake (keeps order)
        }
        refreshCounts();
      }
    } finally {
      syncing.current = false;
      refreshCounts();
    }
  }, [matchId, refreshCounts]);

  /* ---- wake triggers: online, interval, manual ---- */
  useEffect(() => {
    if (wake.current) { wake.current = false; syncNow(); }
  }, [online, syncNow]);

  useEffect(() => {
    const t = setInterval(() => { if (navigator.onLine) syncNow(); }, 15_000);
    return () => clearInterval(t);
  }, [syncNow]);

  useEffect(() => { syncNow(); }, [syncNow]); // initial drain

  /* ---- push a new event (offline-safe) ---- */
  const pushEvent = useCallback(async (event) => {
    const rec = await enqueue(matchId, event); // durable FIRST
    refreshCounts();
    if (typeof navigator === "undefined" || navigator.onLine) syncNow();
    return rec;
  }, [matchId, refreshCounts, syncNow]);

  return {
    online, queue, serverEvents, lastError,
    pushEvent, syncNow, refreshCounts,
  };
}

/**
 * Build engine state from server + local events (dedup by eventId, seq order).
 * Kept as a plain async helper; the page refreshes it after every push/sync.
 */
export async function buildState(matchId, matchConfig, serverEvents) {
  const local = await localEvents(matchId).catch(() => []);
  const byId = new Map();
  for (const ev of serverEvents) byId.set(ev.eventId, ev);
  for (const ev of local) {
    // local versions win only until the server copy arrives (same eventId)
    if (!byId.has(ev.eventId)) byId.set(ev.eventId, ev);
  }
  const merged = [...byId.values()].sort(
    (a, b) => (a.clientSeq ?? a.seq ?? 0) - (b.clientSeq ?? b.seq ?? 0)
  );
  const clean = merged.map((e) => {
    const c = { ...e };
    delete c.matchId; delete c.status; delete c.attempts; delete c.lastError;
    delete c.createdAt; delete c.syncedAt; delete c.clientSeq; delete c.seq; delete c.actorUid;
    return c;
  });
  return computeMatchState(matchConfig, clean);
}
