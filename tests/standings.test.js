import { test } from "node:test";
import assert from "node:assert/strict";
import { computeMatchState, makeDeliveryEvent, newEventId } from "../src/engine/scoringEngine.js";
import { computeStandings, computePlayerStats } from "../src/engine/standings.js";

const cfg = (a = "A", b = "B", overs = 2) => ({
  teams: [{ id: a, name: a }, { id: b, name: b }],
  overs, playersPerTeam: 3,
  battingOrderA: [`${a}-1`, `${a}-2`, `${a}-3`],
  battingOrderB: [`${b}-1`, `${b}-2`, `${b}-3`],
  firstBattingTeamId: a,
});

function delivery(opts) {
  return makeDeliveryEvent({ ...opts, eventId: newEventId() });
}

/** Build a state where A batted 12 balls scoring r per ball, then B batted s per ball. */
function buildMatch(r, s) {
  const c = cfg();
  const evs = [];
  for (let i = 0; i < 12; i++) evs.push(delivery({ runs: r }));
  evs.push(delivery({ runs: 0, endInnings: true })); // ends within the over quota
  evs.push({ type: "START_INNINGS", eventId: newEventId() });
  for (let i = 0; i < 12; i++) evs.push(delivery({ runs: s }));
  return { config: c, state: computeMatchState(c, evs) };
}

test("standings: two completed matches give correct points and symmetric NRR", () => {
  const m1 = buildMatch(5, 3);   // A 60, B 36: A defends
  const m2 = buildMatch(2, 3);   // A 24, B chases target 25 and wins mid-innings

  const matches = [
    { id: "m1", teamAId: "A", teamBId: "B" },
    { id: "m2", teamAId: "A", teamBId: "B" },
  ];
  const states = { m1: m1.state, m2: m2.state };

  assert.equal(m1.state.result.winnerTeamId, "A");
  assert.equal(m2.state.result.winnerTeamId, "B");

  const table = computeStandings(matches, states);
  const a = table.find((r) => r.teamId === "A");
  const b = table.find((r) => r.teamId === "B");

  assert.equal(a.played, 2);
  assert.equal(b.played, 2);
  assert.equal(a.won, 1);
  assert.equal(b.won, 1);
  assert.equal(a.points, 2);
  assert.equal(b.points, 2);

  // NRR is exactly antisymmetric: runs/balls for A == runs/balls against B
  assert.ok(Math.abs(b.nrr + a.nrr) < 1e-12, `a=${a.nrr} b=${b.nrr}`);
  assert.ok(a.runsFor === b.runsAgainst);
  assert.ok(a.ballsFor === b.ballsAgainst);
});

test("standings: all-out innings charged the full over quota", () => {
  const c = cfg("A", "B", 5);
  const evs = [];
  // A all out: 2 wickets = maxWickets (playersPerTeam 3 -> maxWickets 2)
  evs.push(delivery({ runs: 1, wicket: { howOut: "bowled" } }));
  evs.push(delivery({ runs: 1, wicket: { howOut: "bowled" } }));
  // innings completes on all-out automatically
  const st = computeMatchState(c, evs);
  // innings 1 all-out: innings completes, but the MATCH is not completed yet
  assert.equal(st.innings[0].completed, true);
  assert.equal(st.completed, false);

  const table = computeStandings([{ id: "m", teamAId: "A", teamBId: "B" }], { m: st });
  const a = table.find((r) => r.teamId === "A");
  assert.equal(a.ballsFor, 30); // full 5-over quota, not the 2 legal balls faced
  assert.equal(a.runsFor, 2);
  assert.equal(a.played, 0);   // match not completed -> no points yet
});

test("standings: tie awards 1 point each, result without winner = no result", () => {
  const c = cfg("A", "B", 1);
  const evs = [delivery({ runs: 1, endInnings: true })];
  const st = computeMatchState(c, evs); // 1 innings only, incomplete match
  const table = computeStandings([{ id: "m", teamAId: "A", teamBId: "B" }], {
    m: { ...st, completed: true, result: { winnerTeamId: null, tie: true, text: "Tie" } },
  });
  const a = table.find((r) => r.teamId === "A");
  assert.equal(a.tied, 1);
  assert.equal(a.points, 1);

  const table2 = computeStandings([{ id: "m", teamAId: "A", teamBId: "B" }], {
    m: { ...st, completed: true, result: { winnerTeamId: null, text: "No result" } },
  });
  assert.equal(table2.find((r) => r.teamId === "B").points, 1);
});

test("standings: sort by points then NRR", () => {
  const m1 = buildMatch(5, 3);
  const m2 = buildMatch(2, 3);
  const matches = [{ id: "m1", teamAId: "A", teamBId: "B" }, { id: "m2", teamAId: "A", teamBId: "B" }];
  const table = computeStandings(matches, { m1: m1.state, m2: m2.state });
  assert.equal(table.length, 2);
  assert.equal(table[0].points, table[1].points); // 2 each
});

test("player stats: batting and bowling aggregate across matches", () => {
  const c = cfg("A", "B", 2);
  const evs = [
    delivery({ runs: 4 }), delivery({ runs: 6 }), delivery({ runs: 1 }),
    { type: "SWAP_BATTERS", eventId: newEventId() },
    delivery({ runs: 2, wicket: { howOut: "bowled" } }),
  ];
  const st = computeMatchState(c, evs);
  const stats = computePlayerStats({ m: st });

  const striker = stats.find((p) => p.playerId === "A-1");
  assert.ok(striker, "A-1 batted");
  // 4,6 (A-1) then the odd single rotates strike to A-2; the explicit SWAP
  // rotates it BACK to A-1, who then faces the wicket ball too:
  // A-1: 4+6+1+2 = 13 runs off 4 balls, out "Bowled"
  assert.equal(striker.batting.runs, 13);
  assert.equal(striker.batting.balls, 4);
  assert.equal(striker.batting.outs, 1);
  assert.equal(striker.batting.strikeRate, 325);

  // bowler gets credit for the bowled wicket only if a bowler was set —
  // no CHANGE_BOWLER here, so bowlers map is empty
  assert.equal(stats.every((p) => p.bowling.wickets === 0), true);

  // with a named bowler, wicket + runs charged
  const evs2 = [
    { type: "CHANGE_BOWLER", bowlerId: "B-1", eventId: newEventId() },
    delivery({ runs: 4, wicket: { howOut: "bowled" } }),
  ];
  const st2 = computeMatchState(c, evs2);
  const stats2 = computePlayerStats({ m: st2 });
  const bowler = stats2.find((p) => p.playerId === "B-1");
  assert.equal(bowler.bowling.wickets, 1);
  assert.equal(bowler.bowling.runs, 4);
  assert.equal(bowler.bowling.balls, 1);
  assert.equal(bowler.bowling.best, "1/4");
});

test("player stats: fifty/hundred counted once, HS tracked", () => {
  const c = cfg("A", "B", 20);
  const evs = [];
  for (let i = 0; i < 25; i++) evs.push(delivery({ runs: 4 })); // 25 fours
  evs.push(delivery({ runs: 0, wicket: { howOut: "caught" } }));
  const st = computeMatchState(c, evs);
  const stats = computePlayerStats({ m: st });
  const striker = stats.find((p) => p.playerId === "A-1");
  // strike rotates at the end of each over: A-1 bats overs 1, 3 and over 5
  // (13 fours = 52 runs, then caught on the 14th ball faced in that over)
  assert.equal(striker.batting.runs, 52);
  assert.equal(striker.batting.balls, 14);
  assert.equal(striker.batting.best, 52);
  assert.equal(striker.batting.fifties, 1);
  assert.equal(striker.batting.hundreds, 0);
  assert.equal(striker.batting.outs, 1);
  assert.equal(striker.batting.average, 52);
});
