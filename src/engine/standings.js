/**
 * VCL STANDINGS & PLAYER STATS ENGINE — pure functions, no Firebase deps.
 *
 * Consumes the ball-by-ball match states produced by computeMatchState()
 * and derives:
 *  - Tournament points tables with Net Run Rate (NRR) per official rules:
 *      NRR = (runs scored / overs faced) - (runs conceded / overs bowled)
 *    A team bowled out is credited with its FULL quota of overs (standard
 *    T20 convention); "all out" comes from wickets >= maxWickets.
 *  - Player aggregates across matches: batting (runs, HS, avg, SR, 50s/100s)
 *    and bowling (overs, runs, wickets, econ, best).
 */

/** Innings contribution of one team: { runs, balls, allOut, maxWickets } */
function inningsScore(inn, quotaBalls) {
  const allOut = inn.wickets >= inn.maxWickets && inn.completed;
  return {
    runs: inn.runs,
    balls: allOut ? quotaBalls : inn.legalBalls, // all-out => full quota for NRR
    rawBalls: inn.legalBalls,
    allOut,
  };
}

const NRR_EPS_BALLS = 1; // avoid div-by-zero for 0-ball teams

/**
 * Build standings from matches + their computed states.
 * matches: [{ id, teamAId, teamBId, tournamentId?, status, ... }]
 * states:  { [matchId]: engineState | null }
 * Scoring: win = 2 pts, tie / no result = 1, loss = 0.
 */
export function computeStandings(matches, states) {
  const table = new Map(); // teamId -> row

  const row = (teamId) => {
    if (!table.has(teamId)) {
      table.set(teamId, {
        teamId, played: 0, won: 0, lost: 0, tied: 0, noResult: 0, points: 0,
        runsFor: 0, ballsFor: 0, runsAgainst: 0, ballsAgainst: 0,
      });
    }
    return table.get(teamId);
  };

  for (const m of matches) {
    const st = states[m.id];
    const a = m.teamAId;
    const b = m.teamBId;
    if (!a || !b) continue;

    const done = st?.completed && st.result;
    if (done) {
      row(a).played += 1; row(b).played += 1;
    }

    // NRR uses only innings where the team actually batted (any status)
    for (const inn of st?.innings ?? []) {
      if (!inn || inn.legalBalls === 0) continue;
      const quota = inn.totalBalls || inn.legalBalls;
      const bat = inningsScore(inn, quota);
      const batRow = row(inn.battingTeamId);
      batRow.runsFor += bat.runs; batRow.ballsFor += bat.balls;
      const bowlRow = row(inn.bowlingTeamId);
      bowlRow.runsAgainst += bat.runs; bowlRow.ballsAgainst += bat.balls;
    }

    if (!done) continue;

    const winner = st.result.winnerTeamId;
    if (winner === a || winner === b) {
      const w = row(winner);
      w.won += 1; w.points += 2;
      const l = row(winner === a ? b : a);
      l.lost += 1;
    } else if (st.result.tie) {
      row(a).tied += 1; row(a).points += 1;
      row(b).tied += 1; row(b).points += 1;
    } else {
      // result set but no winner and not a tie => no result (abandoned etc.)
      row(a).noResult += 1; row(a).points += 1;
      row(b).noResult += 1; row(b).points += 1;
    }
  }

  const rows = [...table.values()].map((r) => ({
    ...r,
    nrr:
      r.ballsFor > 0 || r.ballsAgainst > 0
        ? (r.runsFor / Math.max(r.ballsFor, NRR_EPS_BALLS)) * 6
          - (r.runsAgainst / Math.max(r.ballsAgainst, NRR_EPS_BALLS)) * 6
        : 0,
  }));

  rows.sort((x, y) =>
    y.points - x.points
    || y.nrr - x.nrr
    || y.won - x.won
    || x.teamId.localeCompare(y.teamId)
  );
  return rows;
}

/** Player batting + bowling aggregates across all innings of all matches. */
export function computePlayerStats(states) {
  const players = new Map(); // playerId -> { batting: {...}, bowling: {...} }

  const p = (id) => {
    if (!id) return null;
    if (!players.has(id)) {
      players.set(id, {
        batting: { innings: 0, runs: 0, balls: 0, outs: 0, notOuts: 0, best: 0, fifties: 0, hundreds: 0, fours: 0, sixes: 0 },
        bowling: { overs: 0, balls: 0, runs: 0, wickets: 0, bestWickets: 0, bestRuns: null, wides: 0, noBalls: 0 },
      });
    }
    return players.get(id);
  };

  for (const [matchId, st] of Object.entries(states)) {
    for (const inn of st?.innings ?? []) {
      if (!inn) continue;
      // batting
      for (const [id, b] of Object.entries(inn.batters || {})) {
        if (b.balls === 0 && b.runs === 0 && !b.out) continue; // never faced a ball
        const s = p(id)?.batting;
        if (!s) continue;
        s.innings += 1;
        s.runs += b.runs; s.balls += b.balls;
        s.fours += b.fours; s.sixes += b.sixes;
        if (b.out) s.outs += 1; else s.notOuts += 1;
        if (b.runs > s.best) s.best = b.runs;
        if (b.runs >= 100) s.hundreds += 1;
        else if (b.runs >= 50) s.fifties += 1;
      }
      // bowling
      for (const [id, w] of Object.entries(inn.bowlers || {})) {
        const s = p(id)?.bowling;
        if (!s) continue;
        s.balls += w.balls; s.runs += w.runs; s.wickets += w.wickets;
        s.wides += w.wides; s.noBalls += w.noBalls;
        if (s.bestWickets < w.wickets || (s.bestWickets === w.wickets && (s.bestRuns == null || w.runs < s.bestRuns))) {
          s.bestWickets = w.wickets; s.bestRuns = w.runs;
        }
      }
    }
  }

  const list = [...players.entries()].map(([id, v]) => {
    const bat = v.batting;
    const avg = bat.outs > 0 ? bat.runs / bat.outs : bat.runs > 0 ? bat.runs : 0;
    const sr = bat.balls > 0 ? (bat.runs / bat.balls) * 100 : 0;
    const bowl = v.bowling;
    const econ = bowl.balls > 0 ? (bowl.runs / bowl.balls) * 6 : 0;
    return {
      playerId: id,
      batting: { ...bat, average: avg, strikeRate: sr },
      bowling: { ...bowl, economy: econ, best: bowl.bestWickets > 0 ? `${bowl.bestWickets}/${bowl.bestRuns ?? 0}` : null },
    };
  });
  return list;
}
