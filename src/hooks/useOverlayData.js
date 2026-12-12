import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot, collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "../config/firebase.js";
import { computeMatchState } from "../engine/scoringEngine.js";

/**
 * Realtime overlay data for one match (read-only, works signed-out).
 *
 * - Streams matches/{id}, matches/{id}/deliveries and
 *   matches/{id}/broadcast_settings.
 * - Folds deliveries through the engine for score/batters/bowler/CRR/RRR.
 * - ANIMATION TRIGGER, reconnect-safe: the id of the last delivery that
 *   produced a "flash" (4/6/wicket) is persisted in sessionStorage; on
 *   refresh/reconnect an old flash is never replayed. broadcast_settings
 *   graphics have a monotonically increasing triggerSeq for the same reason.
 */
export function useOverlayData(matchId) {
  const [match, setMatch] = useState(null);
  const [deliveries, setDeliveries] = useState([]);
  const [settings, setSettings] = useState(null);
  const [state, setState] = useState(null);
  const [flash, setFlash] = useState(null); // { kind: "FOUR"|"SIX"|"WICKET", id }
  const [graphic, setGraphic] = useState(null); // manual graphic from control panel
  const seenFlash = useRef(null);
  const seenGraphicSeq = useRef(0);
  const [roster, setRoster] = useState({}); // { [playerId]: { name } }
  const [teamNames, setTeamNames] = useState({}); // { [teamId]: name }
  const milestones = useRef(new Set()); // "playerId:50" keys already celebrated

  /* teams + players, fetched ONCE per match (static reference data) —
     used for real names on the overlay. Fails soft to IDs. */
  useEffect(() => {
    if (!db || !matchId) return undefined;
    let active = true;
    (async () => {
      try {
        const [teamsSnap, playersSnap] = await Promise.all([
          getDocs(collection(db, "teams")),
          getDocs(query(collection(db, "players"), orderBy("createdAt", "asc"))),
        ]);
        if (!active) return;
        const tn = {};
        for (const t of teamsSnap.docs) tn[t.id] = t.data().name || t.id;
        setTeamNames(tn);
        const r = {};
        for (const p of playersSnap.docs) r[p.id] = { name: p.data().name || p.id, teamId: p.data().teamId };
        setRoster(r);
      } catch { /* rules not deployed / offline — IDs shown instead */ }
    })();
    return () => { active = false; };
  }, [matchId]);

  /* match doc */
  useEffect(() => {
    if (!db || !matchId) return undefined;
    return onSnapshot(doc(db, "matches", matchId), (s) => setMatch(s.exists() ? { id: s.id, ...s.data() } : null));
  }, [matchId]);

  /* deliveries */
  useEffect(() => {
    if (!db || !matchId) return undefined;
    let active = true;
    let unsub = () => {};
    (async () => {
      const snap = await getDocs(collection(db, "matches", matchId, "deliveries"));
      if (!active) return;
      setDeliveries(snap.docs.map((d) => ({ ...d.data(), eventId: d.id })));
      unsub = onSnapshot(collection(db, "matches", matchId, "deliveries"), (s2) => {
        setDeliveries(s2.docs.map((d) => ({ ...d.data(), eventId: d.id })));
      });
    })();
    return () => { active = false; unsub(); };
  }, [matchId]);

  /* broadcast settings (manual graphics) */
  useEffect(() => {
    if (!db || !matchId) return undefined;
    return onSnapshot(doc(db, "matches", matchId, "broadcast_settings", "current"), (s) => {
      if (!s.exists()) return;
      const data = s.data();
      setSettings(data);
      // no-repeat: only fire when triggerSeq advances beyond what we saw
      if (data.triggerSeq && data.triggerSeq > seenGraphicSeq.current) {
        seenGraphicSeq.current = data.triggerSeq;
        if (data.activeGraphic) setGraphic({ ...data.activeGraphic, seq: data.triggerSeq });
      }
    });
  }, [matchId]);

  /* fold engine + derive flash */
  useEffect(() => {
    if (!match || deliveries.length === 0) { setState(null); return; }
    const ppt = Number(match.playersPerTeam) || 11;
    const idA = match.teamAId || "A";
    const idB = match.teamBId || "B";
    /* real batting orders from roster, synthetic fallback */
    const orderFor = (teamId) => {
      const real = Object.entries(roster)
        .filter(([, p]) => p.teamId === teamId)
        .slice(0, ppt)
        .map(([pid]) => pid);
      return real.length >= 2
        ? real
        : Array.from({ length: ppt }, (_, i) => `${teamId}-P${i + 1}`);
    };
    const config = {
      teams: [
        { id: idA, name: teamNames[idA] || idA },
        { id: idB, name: teamNames[idB] || idB },
      ],
      overs: Number(match.overs) || 20,
      playersPerTeam: ppt,
      battingOrderA: orderFor(idA),
      battingOrderB: orderFor(idB),
      firstBattingTeamId: idA,
    };
    const evs = [...deliveries].sort((a, b) => (a.clientSeq ?? 0) - (b.clientSeq ?? 0));
    let s;
    try { s = computeMatchState(config, evs.map(({ eventId, clientSeq, actorUid, receivedAt, ...e }) => e)); } catch { return; }
    setState(s);

    /* last delivery flash (4/6/W) — by event seq, not Firestore doc order */
    const last = evs[evs.length - 1];
    if (!last || last.type !== "DELIVERY") return;
    const key = `vcl-flash-${matchId}`;
    const lastFlashId = seenFlash.current ?? sessionStorage.getItem(key);
    if (last.eventId !== lastFlashId) {
      seenFlash.current = last.eventId;
      sessionStorage.setItem(key, last.eventId);
      let kind = null;
      if (last.wicket) kind = "WICKET";
      else if (!last.extra && last.runs === 4) kind = "FOUR";
      else if (!last.extra && last.runs === 6) kind = "SIX";
      /* batter milestones override the boundary flash */
      const cur = s.innings?.[s.currentInnings];
      const st = cur?.batters?.[cur.strikerId];
      if (st && !st.out) {
        for (const [runs, label] of [[50, "FIFTY"], [100, "HUNDRED"]]) {
          const mk = `${cur.strikerId}:${runs}`;
          if (st.runs >= runs && !milestones.current.has(mk)) {
            milestones.current.add(mk);
            kind = label;
          }
        }
      }
      if (kind) setFlash({ kind, id: `${last.eventId}:${kind}` });
    }
  }, [match, deliveries, matchId, roster, teamNames]);

  const clearFlash = () => setFlash(null);
  const clearGraphic = () => setGraphic(null);

  return { match, state, deliveries, flash, clearFlash, graphic, clearGraphic, settings, roster, teamNames };
}
