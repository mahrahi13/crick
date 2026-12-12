/**
 * VCL scoring engine automated tests — run with: npm test   (node --test)
 * Covers every cricket rule the engine implements.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeMatchState, makeDeliveryEvent, formatOvers, currentRunRate,
  requiredRunRate, DISMISSALS, reduceInnings, initialInnings,
} from "../src/engine/scoringEngine.js";

const CONFIG = {
  teams: [{ id: "A", name: "Alpha" }, { id: "B", name: "Bravo" }],
  overs: 2, // 12-ball innings for fast tests
  playersPerTeam: 4, // 3 wickets = all out
  battingOrderA: ["a1", "a2", "a3", "a4"],
  battingOrderB: ["b1", "b2", "b3", "b4"],
  firstBattingTeamId: "A",
};

const d = (opts) => makeDeliveryEvent(opts);
const B = (events, config = CONFIG) => computeMatchState(config, events);

/* ---------------- basic runs & strike rotation ---------------- */

test("score accumulates and overs format correctly", () => {
  const s = B([
    { type: "CHANGE_BOWLER", bowlerId: "bx" },
    d({ runs: 1 }), d({ runs: 2 }), d({ runs: 4 }),
  ]);
  const inn = s.innings[0];
  assert.equal(inn.runs, 7);
  assert.equal(inn.legalBalls, 3);
  assert.equal(formatOvers(inn.legalBalls), "0.3");
});

test("strike rotates on odd runs and stays on even", () => {
  const s = B([
    { type: "CHANGE_BOWLER", bowlerId: "bx" },
    d({ runs: 1 }), // odd -> swap: striker a2
    d({ runs: 2 }), // even -> no swap
  ]);
  assert.equal(s.innings[0].strikerId, "a2");
  assert.equal(s.innings[0].nonStrikerId, "a1");
});

test("end of over rotates strike", () => {
  const events = [{ type: "CHANGE_BOWLER", bowlerId: "bx" }];
  for (let i = 0; i < 6; i++) events.push(d({ runs: 0 }));
  const s = B(events);
  assert.equal(s.innings[0].legalBalls, 6);
  assert.equal(s.innings[0].strikerId, "a2"); // 6 dots, end-of-over swap
  assert.equal(s.innings[0].overSummaries.length, 1);
});

/* ---------------- extras ---------------- */

test("wide: 1 run to team, not to batter, not a legal ball, charged to bowler", () => {
  const s = B([
    { type: "CHANGE_BOWLER", bowlerId: "bx" },
    d({ extra: "wide" }),
  ]);
  const inn = s.innings[0];
  assert.equal(inn.runs, 1);
  assert.equal(inn.legalBalls, 0);
  assert.equal(inn.extras.wides, 1);
  assert.equal(inn.batters.a1.balls, 0);
  assert.equal(inn.batters.a1.runs, 0);
  assert.equal(inn.bowlers.bx.runs, 1);
  assert.equal(inn.bowlers.bx.wides, 1);
});

test("no ball: 1 + off-bat runs count to batter, but ball faced does not", () => {
  const s = B([
    { type: "CHANGE_BOWLER", bowlerId: "bx" },
    d({ extra: "noball", runs: 4 }),
  ]);
  const inn = s.innings[0];
  assert.equal(inn.runs, 5); // 1 nb + 4 off bat
  assert.equal(inn.legalBalls, 0);
  assert.equal(inn.batters.a1.runs, 4);
  assert.equal(inn.batters.a1.balls, 0);
  assert.equal(inn.batters.a1.fours, 1);
  assert.equal(inn.extras.noBalls, 1);
  assert.equal(inn.bowlers.bx.runs, 5);
  assert.equal(inn.bowlers.bx.noBalls, 1);
});

test("bye: legal ball, batter faces it, runs not to batter nor bowler", () => {
  const s = B([
    { type: "CHANGE_BOWLER", bowlerId: "bx" },
    d({ extra: "bye", runs: 2 }),
  ]);
  const inn = s.innings[0];
  assert.equal(inn.runs, 2);
  assert.equal(inn.legalBalls, 1);
  assert.equal(inn.extras.byes, 2);
  assert.equal(inn.batters.a1.balls, 1);
  assert.equal(inn.batters.a1.runs, 0);
  assert.equal(inn.bowlers.bx.runs, 0); // byes not charged
});

test("leg bye: same rules as bye, tallied separately", () => {
  const s = B([
    { type: "CHANGE_BOWLER", bowlerId: "bx" },
    d({ extra: "legbye", runs: 1 }),
  ]);
  const inn = s.innings[0];
  assert.equal(inn.extras.legByes, 1);
  assert.equal(inn.batters.a1.balls, 1);
  // odd runs -> strike rotated
  assert.equal(inn.strikerId, "a2");
});

test("penalty runs add to team and extras", () => {
  const s = B([{ type: "CHANGE_BOWLER", bowlerId: "bx" }, d({ penalty: 5 })]);
  assert.equal(s.innings[0].runs, 5);
  assert.equal(s.innings[0].extras.penalty, 5);
});

/* ---------------- wickets ---------------- */

test("bowled: batter out, bowler credited, next batter in, FOW recorded", () => {
  const s = B([
    { type: "CHANGE_BOWLER", bowlerId: "bx" },
    d({ runs: 0, wicket: { howOut: "bowled" } }),
  ]);
  const inn = s.innings[0];
  assert.equal(inn.wickets, 1);
  assert.equal(inn.batters.a1.out, true);
  assert.equal(inn.batters.a1.howOut, "Bowled");
  assert.equal(inn.bowlers.bx.wickets, 1);
  assert.equal(inn.strikerId, "a3"); // a3 came in at striker end
  assert.equal(inn.fallOfWickets.length, 1);
  assert.equal(inn.fallOfWickets[0].wicketNo, 1);
});

test("run out: NOT credited to bowler", () => {
  const s = B([
    { type: "CHANGE_BOWLER", bowlerId: "bx" },
    d({ runs: 0, wicket: { howOut: "run_out" } }),
  ]);
  assert.equal(s.innings[0].bowlers.bx.wickets, 0);
  assert.equal(s.innings[0].wickets, 1);
});

test("retired out: counts as wicket, next batter in", () => {
  const s = B([d({ runs: 0, wicket: { howOut: "retired_out" } })]);
  const inn = s.innings[0];
  assert.equal(inn.wickets, 1);
  assert.equal(inn.batters.a1.howOut, "Retired Out");
  assert.equal(inn.strikerId, "a3");
});

test("all dismissals are valid input; invalid throws", () => {
  assert.doesNotThrow(() => makeDeliveryEvent({ wicket: { howOut: DISMISSALS[0] } }));
  assert.throws(() => makeDeliveryEvent({ wicket: { howOut: "zapped" } }));
  assert.throws(() => makeDeliveryEvent({ runs: 9 }));
  assert.throws(() => makeDeliveryEvent({ extra: "marmite" }));
});

/* ---------------- over & innings completion ---------------- */

test("innings completes at over limit", () => {
  const events = [{ type: "CHANGE_BOWLER", bowlerId: "bx" }];
  for (let i = 0; i < 12; i++) events.push(d({ runs: 1 }));
  const s = B(events);
  assert.equal(s.innings[0].completed, true);
  assert.equal(s.innings[0].legalBalls, 12);
  assert.equal(s.innings[0].runs, 12);
});

test("innings completes on all out before overs done", () => {
  const events = [{ type: "CHANGE_BOWLER", bowlerId: "bx" }];
  for (let i = 0; i < 3; i++) events.push(d({ runs: 0, wicket: { howOut: "bowled" } }));
  const s = B(events);
  assert.equal(s.innings[0].completed, true);
  assert.equal(s.innings[0].wickets, 3);
  assert.equal(s.innings[0].legalBalls, 3);
  // further deliveries are ignored after completion
  events.push(d({ runs: 6 }));
  assert.equal(B(events).innings[0].runs, 0);
});

/* ---------------- partnerships ---------------- */

test("partnership resets on a wicket and accumulates runs/balls", () => {
  const s = B([
    { type: "CHANGE_BOWLER", bowlerId: "bx" },
    d({ runs: 4 }), d({ runs: 1 }), d({ runs: 2 }),
    d({ runs: 0, wicket: { howOut: "caught" } }),
    d({ runs: 3 }),
  ]);
  const inn = s.innings[0];
  assert.equal(inn.partnerships.length, 1);
  assert.equal(inn.partnerships[0].runs, 7); // 4+1+2
  assert.equal(inn.partnerships[0].balls, 4); // incl. the wicket delivery
  assert.equal(inn.currentPartnership.runs, 3);
});

/* ---------------- second innings, target & result ---------------- */

/** First innings: 12 runs in 12 balls (1s), then hand control to the helper. */
function baseWithSecondInnings(secondInningsBuilder) {
  const events = [{ type: "CHANGE_BOWLER", bowlerId: "bx" }];
  for (let i = 0; i < 12; i++) events.push(d({ runs: 1 })); // 12 runs, innings completes
  events.push({ type: "START_INNINGS" });
  events.push({ type: "CHANGE_BOWLER", bowlerId: "ay" });
  secondInningsBuilder(events);
  return B(events);
}

test("target = first innings runs + 1", () => {
  const s = baseWithSecondInnings(() => {});
  assert.equal(s.target, 13);
  assert.equal(s.innings.length, 2);
  assert.equal(s.innings[1].battingTeamId, "B");
});

test("chase successful: batting team wins by wickets", () => {
  const s = baseWithSecondInnings((evs) => {
    evs.push(d({ runs: 6 }), d({ runs: 6 }), d({ runs: 1 })); // 13 off 3
  });
  assert.equal(s.completed, true);
  assert.equal(s.result.winnerTeamId, "B");
  assert.match(s.result.text, /won by 3 wickets/);
});

test("defended: bowling team wins by runs", () => {
  const s = baseWithSecondInnings((evs) => {
    evs.push(d({ runs: 4 }), d({ runs: 4 })); // 8 on board
    evs.push(d({ runs: 2, wicket: { howOut: "bowled" } })); // 10 total? 4+4+2=10, 1 wicket
    evs.push(d({ runs: 0, wicket: { howOut: "bowled" } })); // 2nd
    evs.push(d({ runs: 0, wicket: { howOut: "bowled" } })); // all out for 10
  });
  assert.equal(s.completed, true);
  assert.equal(s.result.winnerTeamId, "A");
  assert.equal(s.innings[1].runs, 10);
  assert.match(s.result.text, /won by 2 runs/);
});

/* ---------------- run rates ---------------- */

test("CRR and RRR compute correctly", () => {
  const events = [{ type: "CHANGE_BOWLER", bowlerId: "bx" }];
  for (let i = 0; i < 6; i++) events.push(d({ runs: 2 })); // 12 runs off 6 balls
  for (let i = 0; i < 6; i++) events.push(d({ runs: 0 })); // complete the innings
  events.push({ type: "START_INNINGS" });
  events.push({ type: "CHANGE_BOWLER", bowlerId: "ay" });
  events.push(d({ runs: 1 }), d({ runs: 1 })); // 2 off 2
  const s = B(events);
  assert.equal(currentRunRate(s.innings[1]).toFixed(2), "6.00");
  const rrr = requiredRunRate(s);
  // target 13, 2 scored, 10 balls left -> 11/10*6
  assert.equal(rrr.toFixed(2), "6.60");
});

/* ---------------- event sourcing: undo / corrections ---------------- */

test("undo = replay without last event; audit history preserved", () => {
  const events = [
    { type: "CHANGE_BOWLER", bowlerId: "bx" },
    d({ runs: 4 }),
    d({ runs: 6 }),
    d({ runs: 1 }),
  ];
  const withLast = B(events);
  assert.equal(withLast.innings[0].runs, 11);

  const undone = B(events.slice(0, -1)); // replay minus last delivery
  assert.equal(undone.innings[0].runs, 10);
  assert.equal(undone.innings[0].legalBalls, 2);

  // replaying the SAME event id again is safe for dedup (idempotency layers on this)
  const ev = events[events.length - 1];
  assert.equal(ev.eventId != null, true);
});

test("events are immutable inputs: original state unaffected by later fold", () => {
  const events = [{ type: "CHANGE_BOWLER", bowlerId: "bx" }, d({ runs: 3 })];
  const s1 = B(events);
  const s2 = B([...events, d({ runs: 2 })]);
  assert.equal(s1.innings[0].runs, 3);
  assert.equal(s2.innings[0].runs, 5);
});

/* ---------------- manual overrides ---------------- */

test("SWAP_BATTERS and SET_BATTERS override ends", () => {
  const s = B([
    { type: "CHANGE_BOWLER", bowlerId: "bx" },
    { type: "SWAP_BATTERS" }, // a2 on strike
    { type: "SET_BATTERS", strikerId: "a4" }, // manual override
  ]);
  assert.equal(s.innings[0].strikerId, "a4");
  assert.equal(s.innings[0].nonStrikerId, "a1");
});

test("END_INNINGS declaration support", () => {
  const s = B([{ type: "END_INNINGS" }]);
  assert.equal(s.innings[0].completed, true);
});

/* ---------------- misc validation ---------------- */

test("runs off a wide must go through extraRuns", () => {
  assert.throws(() => makeDeliveryEvent({ extra: "wide", runs: 2 }));
  assert.doesNotThrow(() => makeDeliveryEvent({ extra: "wide", extraRuns: 2 })); // wide+2 byes
  const s = B([{ type: "CHANGE_BOWLER", bowlerId: "bx" }, makeDeliveryEvent({ extra: "wide", extraRuns: 2 })]);
  assert.equal(s.innings[0].runs, 3);
  assert.equal(s.innings[0].extras.wides, 3);
});

test("reduceInnings on a completed innings is a no-op", () => {
  const inn = initialInnings({ overs: 1, playersPerTeam: 2, battingOrder: ["x", "y"] });
  inn.completed = true;
  const out = reduceInnings(inn, makeDeliveryEvent({ runs: 6 }));
  assert.equal(out.runs, 0);
});
