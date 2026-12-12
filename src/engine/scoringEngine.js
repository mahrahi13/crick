/**
 * VCL CRICKET SCORING ENGINE — pure logic, zero React / zero Firebase.
 *
 * Design: event sourcing.
 *  - Every ball is an immutable DELIVERY event (unique eventId).
 *  - Match state is a pure fold: state = computeMatchState(config, events).
 *  - Undo / edit / corrections = replay events minus the amended ones,
 *    which preserves the full audit history (events are never mutated).
 *
 * Cricket rules implemented:
 *  - Wides and no-balls are not legal deliveries (don't advance the over).
 *  - Byes and leg-byes are legal deliveries but are not batter runs
 *    (and are not charged to the bowler).
 *  - Batter runs off a no-ball DO count to the batter (but not balls faced).
 *  - Wide runs go to the team + bowler, never the batter.
 *  - Strike rotation: odd completed runs swap batters; batters also swap at
 *    the end of every over.
 *  - Over completion after exactly BALLS_PER_OVER (default 6) legal deliveries.
 *  - Bowler stats: wides/no-balls charged to the bowler; byes/leg-byes are not.
 *  - Wickets: bowled/caught/lbw/stumped/hit-wicket/caught-behind credit the
 *    bowler; run-out/retired-out/obstructing do not.
 *  - Innings ends at overs limit, all-out (players-1), or END_INNINGS.
 *  - Second-innings target = first innings runs + 1, with result computation.
 */

export const BALLS_PER_OVER = 6;

export const DISMISSALS = [
  "bowled", "caught", "lbw", "run_out", "stumped", "hit_wicket",
  "retired_out", "caught_behind", "obstructing", "timed_out", "handled_ball",
];

export const DISMISSAL_LABELS = {
  bowled: "Bowled", caught: "Caught", lbw: "LBW", run_out: "Run Out",
  stumped: "Stumped", hit_wicket: "Hit Wicket", retired_out: "Retired Out",
  caught_behind: "Caught Behind", obstructing: "Obstructing the Field",
  timed_out: "Timed Out", handled_ball: "Handled the Ball",
};

/** Dismissals credited to the bowler. */
const BOWLER_CREDITED = new Set(["bowled", "caught", "lbw", "stumped", "hit_wicket", "caught_behind"]);

export function formatOvers(legalBalls) {
  return `${Math.floor(legalBalls / BALLS_PER_OVER)}.${legalBalls % BALLS_PER_OVER}`;
}

/** A brand-new innings state. */
export function initialInnings({ battingTeamId, bowlingTeamId, overs, playersPerTeam = 11, battingOrder = [] }) {
  return {
    battingTeamId, bowlingTeamId,
    totalBalls: Math.max(1, overs) * BALLS_PER_OVER,
    maxWickets: Math.max(1, playersPerTeam - 1),
    battingOrder: [...battingOrder],
    runs: 0, wickets: 0, legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 },
    strikerId: battingOrder[0] ?? null,
    nonStrikerId: battingOrder[1] ?? null,
    nextBatterIndex: Math.min(2, battingOrder.length),
    bowlerId: null,
    batters: {}, bowlers: {},
    currentPartnership: { runs: 0, balls: 0 },
    partnerships: [],
    fallOfWickets: [],
    overSummaries: [],
    completed: false,
  };
}

/** A brand-new match state (first innings only). */
export function initialMatchState(config) {
  const first = config.firstBattingTeamId ?? config.battingOrderA?.teamId ?? config.teams?.[0]?.id ?? "A";
  const second = config.teams?.find((t) => t.id !== first)?.id ?? "B";
  return {
    config: { ...config, firstBattingTeamId: first, secondBattingTeamId: second },
    currentInnings: 0,
    innings: [
      initialInnings({
        battingTeamId: first,
        bowlingTeamId: second,
        overs: config.overs ?? 20,
        playersPerTeam: config.playersPerTeam ?? 11,
        battingOrder: config.battingOrderA ?? [],
      }),
    ],
    target: null,
    result: null,
    completed: false,
  };
}

const blankBatter = () => ({ runs: 0, balls: 0, fours: 0, sixes: 0, out: false, howOut: null });
const blankBowler = () => ({ balls: 0, runs: 0, wickets: 0, wides: 0, noBalls: 0 });

const batter = (s, id) => (s.batters[id] ??= blankBatter());
const bowler = (s, id) => (s.bowlers[id] ??= blankBowler());
const swap = (s) => { [s.strikerId, s.nonStrikerId] = [s.nonStrikerId, s.strikerId]; };

export function currentRunRate(inn) {
  return inn.legalBalls === 0 ? 0 : (inn.runs / inn.legalBalls) * BALLS_PER_OVER;
}

export function requiredRunRate(state) {
  const inn = state.innings[state.currentInnings];
  if (state.target == null || inn.completed) return null;
  const ballsLeft = inn.totalBalls - inn.legalBalls;
  if (ballsLeft <= 0) return null;
  return ((state.target - inn.runs) / ballsLeft) * BALLS_PER_OVER;
}

/**
 * Apply one DELIVERY event to an innings state.
 * Event shape: { type:"DELIVERY", runs:0..6, extra:null|"wide"|"noball"|"bye"|"legbye",
 *                extraRuns:0.., penalty:0.., wicket:null|{howOut,batterId?,bowlerCredit?},
 *                endInnings:bool, eventId }
 */
export function reduceInnings(inn, ev) {
  if (inn.completed) return inn;
  const s = inn;

  const runs = Math.max(0, Math.min(6, ev.runs ?? 0));
  const extra = ev.extra ?? null;
  const extraRuns = Math.max(0, ev.extraRuns ?? 0);
  const isLegal = extra !== "wide" && extra !== "noball";

  // ---- team runs ----
  let teamRuns = runs + extraRuns;
  if (extra === "wide") teamRuns = 1 + runs + extraRuns;
  if (extra === "noball") teamRuns = 1 + runs + extraRuns;
  if (ev.penalty) teamRuns += ev.penalty;
  s.runs += teamRuns;

  // ---- batter accounting ----
  if (s.strikerId) {
    const b = batter(s, s.strikerId);
    if (extra === null || extra === "noball") {
      b.runs += runs;
      if (runs === 4) b.fours += 1;
      if (runs === 6) b.sixes += 1;
      if (isLegal) b.balls += 1;
    } else if (extra === "bye" || extra === "legbye") {
      b.balls += 1;
    }
  }

  // ---- extras tally ----
  if (extra === "wide") s.extras.wides += 1 + runs + extraRuns;
  else if (extra === "noball") s.extras.noBalls += 1 + extraRuns;
  else if (extra === "bye") s.extras.byes += runs + extraRuns;
  else if (extra === "legbye") s.extras.legByes += runs + extraRuns;
  if (ev.penalty) s.extras.penalty += ev.penalty;

  // ---- bowler accounting ----
  if (s.bowlerId) {
    const bo = bowler(s, s.bowlerId);
    const notCharged = extra === "bye" || extra === "legbye";
    bo.runs += notCharged ? 0 : teamRuns;
    if (extra === "wide") bo.wides += 1;
    if (extra === "noball") bo.noBalls += 1;
    if (isLegal) bo.balls += 1;
  }

  // ---- partnership ----
  s.currentPartnership.runs += teamRuns;
  s.currentPartnership.balls += isLegal ? 1 : 0;

  // ---- legal ball count ----
  if (isLegal) s.legalBalls += 1;

  // ---- wicket ----
  const w = ev.wicket;
  let wicketFell = false;
  if (w) {
    const outId = w.batterId || s.strikerId;
    const b = batter(s, outId);
    if (!b.out) {
      wicketFell = true;
      b.out = true;
      b.howOut = DISMISSAL_LABELS[w.howOut] ?? w.howOut;
      s.wickets += 1;
      if (s.bowlerId && w.bowlerCredit !== false && BOWLER_CREDITED.has(w.howOut)) {
        bowler(s, s.bowlerId).wickets += 1;
      }
      s.partnerships.push({ ...s.currentPartnership, batterIds: [outId, outId === s.strikerId ? s.nonStrikerId : s.strikerId].filter(Boolean) });
      s.currentPartnership = { runs: 0, balls: 0 };
      s.fallOfWickets.push({
        wicketNo: s.wickets, runs: s.runs, over: formatOvers(s.legalBalls), batterId: outId, howOut: w.howOut,
      });
      // next batter in, at the out batter's end
      const nextId = s.nextBatterIndex < s.battingOrder.length ? s.battingOrder[s.nextBatterIndex++] : null;
      if (outId === s.strikerId) s.strikerId = nextId;
      else s.nonStrikerId = nextId;
    }
  }

  // ---- strike rotation ----
  // Odd completed runs swap the batters (also off wides/no-balls if run).
  // On a dismissal no swap: the new batter is already placed at the right end.
  if (!wicketFell && runs % 2 === 1) swap(s);

  // ---- over completion ----
  let overEnded = false;
  if (isLegal && s.legalBalls > 0 && s.legalBalls % BALLS_PER_OVER === 0) {
    overEnded = true;
    s.overSummaries.push({ overNo: s.legalBalls / BALLS_PER_OVER, bowlerId: s.bowlerId });
    swap(s); // end of over always rotates strike
  }

  // ---- innings end ----
  const oversDone = s.legalBalls >= s.totalBalls;
  const allOut = s.wickets >= s.maxWickets;
  if (oversDone || allOut || ev.endInnings) {
    s.completed = true;
  }

  return s;
}

/**
 * Fold all events into a full match state.
 * Events: DELIVERY | START_INNINGS | END_INNINGS | CHANGE_BOWLER |
 *         SWAP_BATTERS | SET_BATTERS
 */
export function computeMatchState(config, events) {
  const state = initialMatchState(config);

  for (const ev of events) {
    const inn = state.innings[state.currentInnings];

    switch (ev.type) {
      case "DELIVERY": {
        reduceInnings(inn, ev);
        if (state.currentInnings === 1 && state.target != null) {
          if (inn.runs >= state.target) {
            // chase completed the moment the target is reached
            const wicketsLeft = inn.maxWickets - inn.wickets;
            const battingTeamName = config.teams?.find((t) => t.id === inn.battingTeamId)?.name || inn.battingTeamId;
            state.result = {
              winnerTeamId: inn.battingTeamId,
              text: `${battingTeamName} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`,
            };
            state.completed = true;
            inn.completed = true;
          } else if (inn.completed) {
            // innings ended without reaching the target -> defended
            const defTeam = config.teams?.find((t) => t.id === state.innings[0].battingTeamId)?.name || state.innings[0].battingTeamId;
            const margin = state.target - 1 - inn.runs;
            state.result = {
              winnerTeamId: state.innings[0].battingTeamId,
              text: `${defTeam} won by ${margin} run${margin === 1 ? "" : "s"}`,
            };
            state.completed = true;
          }
        }
        break;
      }
      case "START_INNINGS": {
        const first = state.innings[0];
        if (!first.completed) break; // can't start 2nd innings before 1st done
        state.target = first.runs + 1;
        state.innings.push(initialInnings({
          battingTeamId: ev.battingTeamId ?? first.bowlingTeamId,
          bowlingTeamId: ev.bowlingTeamId ?? first.battingTeamId,
          overs: ev.overs ?? state.config.overs ?? 20,
          playersPerTeam: state.config.playersPerTeam ?? 11,
          battingOrder: ev.battingOrder ?? state.config.battingOrderB ?? [],
        }));
        state.currentInnings = 1;
        break;
      }
      case "END_INNINGS": {
        inn.completed = true;
        break;
      }
      case "CHANGE_BOWLER": {
        inn.bowlerId = ev.bowlerId;
        break;
      }
      case "SWAP_BATTERS": {
        swap(inn);
        break;
      }
      case "SET_BATTERS": {
        if (ev.strikerId != null) inn.strikerId = ev.strikerId;
        if (ev.nonStrikerId != null) inn.nonStrikerId = ev.nonStrikerId;
        for (const id of [ev.strikerId, ev.nonStrikerId]) {
          if (id && !inn.battingOrder.includes(id)) {
            inn.battingOrder.push(id);
            if (inn.nextBatterIndex < inn.battingOrder.length) {
              inn.nextBatterIndex = inn.battingOrder.length;
            }
          }
        }
        break;
      }
      default:
        break;
    }
  }
  return state;
}

/** Simple unique event id. */
export function newEventId() {
  if (typeof globalThis.crypto?.randomUUID === "function") return crypto.randomUUID();
  return `ev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Build a validated DELIVERY event. Throws on invalid input.
 * opts: { runs, extra, extraRuns, penalty, wicket:{howOut,batterId?,bowlerCredit?}, endInnings, eventId }
 */
export function makeDeliveryEvent(opts = {}) {
  const runs = opts.runs ?? 0;
  if (!Number.isInteger(runs) || runs < 0 || runs > 6) {
    throw new Error(`invalid runs: ${runs}`);
  }
  if (opts.extra && !["wide", "noball", "bye", "legbye"].includes(opts.extra)) {
    throw new Error(`invalid extra: ${opts.extra}`);
  }
  if (opts.wicket && !DISMISSALS.includes(opts.wicket.howOut)) {
    throw new Error(`invalid dismissal: ${opts.wicket.howOut}`);
  }
  if (opts.extra === "wide" && runs > 0) {
    // runs off a wide are byes in this model; keep explicit via extraRuns
    throw new Error("runs off a wide must be modeled with extraRuns (byes)");
  }
  return {
    type: "DELIVERY",
    runs,
    extra: opts.extra ?? null,
    extraRuns: Math.max(0, opts.extraRuns ?? 0),
    penalty: Math.max(0, opts.penalty ?? 0),
    wicket: opts.wicket ?? null,
    endInnings: Boolean(opts.endInnings),
    eventId: opts.eventId ?? newEventId(),
  };
}
