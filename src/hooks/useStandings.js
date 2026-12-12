import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../config/firebase.js";
import { computeMatchState } from "../engine/scoringEngine.js";
import { computeStandings, computePlayerStats } from "../engine/standings.js";

/**
 * Aggregated tournament data: matches + teams + players + per-match engine
 * states -> standings (NRR) and player stats. Read-only, fetched once per
 * mount (village-scale data), fails soft when rules block reads.
 */
export function useStandings(tournamentId = null) {
  const [data, setData] = useState({ status: "loading", matches: [], teams: [], players: [], states: {}, standings: [], playerStats: [] });

  useEffect(() => {
    if (!db) { setData((d) => ({ ...d, status: "error" })); return undefined; }
    let active = true;
    (async () => {
      try {
        const [matchesSnap, teamsSnap, playersSnap] = await Promise.all([
          getDocs(collection(db, "matches")),
          getDocs(collection(db, "teams")),
          getDocs(collection(db, "players")),
        ]);
        if (!active) return;
        const matches = matchesSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((m) => !tournamentId || m.tournamentId === tournamentId);
        const teams = teamsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const players = playersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

        const states = {};
        for (const m of matches) {
          try {
            const evsSnap = await getDocs(collection(db, "matches", m.id, "deliveries"));
            const evs = evsSnap.docs
              .map((d) => ({ ...d.data(), eventId: d.id }))
              .sort((a, b) => (a.clientSeq ?? 0) - (b.clientSeq ?? 0));
            if (evs.length === 0) { states[m.id] = null; continue; }
            const ppt = Number(m.playersPerTeam) || 11;
            const idA = m.teamAId || "A";
            const idB = m.teamBId || "B";
            states[m.id] = computeMatchState({
              teams: [{ id: idA, name: idA }, { id: idB, name: idB }],
              overs: Number(m.overs) || 20,
              playersPerTeam: ppt,
              battingOrderA: Array.from({ length: ppt }, (_, i) => `${idA}-P${i + 1}`),
              battingOrderB: Array.from({ length: ppt }, (_, i) => `${idB}-P${i + 1}`),
              firstBattingTeamId: idA,
            }, evs.map(({ eventId, clientSeq, actorUid, receivedAt, ...e }) => e));
          } catch { states[m.id] = null; }
        }

        setData({
          status: "ok",
          matches, teams, players, states,
          standings: computeStandings(matches, states),
          playerStats: computePlayerStats(states),
        });
      } catch {
        if (active) setData((d) => ({ ...d, status: "error" }));
      }
    })();
    return () => { active = false; };
  }, [tournamentId]);

  return data;
}
