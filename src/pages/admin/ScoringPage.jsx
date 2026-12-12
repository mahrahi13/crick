import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Undo2, ArrowLeftRight, Flag, Play, Zap, Wifi, WifiOff, RefreshCw,
  CloudUpload, AlertCircle, CheckCircle2, Loader2, ListChecks,
} from "lucide-react";
import {
  makeDeliveryEvent, formatOvers, currentRunRate, requiredRunRate,
  DISMISSALS, DISMISSAL_LABELS, newEventId,
} from "../../engine/scoringEngine.js";
import { useCollection } from "../../hooks/useCollection.js";
import { useMatchScoring, buildState } from "../../hooks/useMatchScoring.js";
import { allForMatch, deleteUnsynced } from "../../offline/idbQueue.js";

/** Convert an engine event into a queueable record (flat, IDB/JSON-safe). */
function flatten(ev) {
  return { ...ev };
}

export default function ScoringPage() {
  const { docs: matches, status: matchesStatus } = useCollection("matches", { orderField: "createdAt", max: 50 });
  const { docs: players } = useCollection("players", { max: 500 });
  const [matchId, setMatchId] = useState(null);
  const selected = matches.find((m) => m.id === matchId) || null;

  /* Real rosters: players assigned to each team, in creation order.
     Falls back to synthetic IDs when a team has no players entered yet. */
  const roster = useCallback((teamId, ppt) => {
    const real = players
      .filter((p) => p.teamId === teamId)
      .slice(0, ppt)
      .map((p) => ({ id: p.id, name: p.name || p.id }));
    return real.length >= 2
      ? real
      : Array.from({ length: ppt }, (_, i) => ({ id: `${teamId}-P${i + 1}`, name: `${teamId} Player ${i + 1}` }));
  }, [players]);

  const matchConfig = useMemo(() => {
    if (!selected) return null;
    const overs = Number(selected.overs) || 20;
    const ppt = Number(selected.playersPerTeam) || 11;
    const teamAId = selected.teamAId || "A";
    const teamBId = selected.teamBId || "B";
    const nameOf = (list, id, fb) => list.find((p) => p.id === id)?.name || fb;
    const rosterA = roster(teamAId, ppt);
    const rosterB = roster(teamBId, ppt);
    return {
      teams: [
        { id: teamAId, name: nameOf(players, teamAId, teamAId) },
        { id: teamBId, name: nameOf(players, teamBId, teamBId) },
      ],
      overs, playersPerTeam: ppt,
      battingOrderA: rosterA.map((p) => p.id),
      battingOrderB: rosterB.map((p) => p.id),
      firstBattingTeamId: teamAId,
      batting: { [teamAId]: rosterA, [teamBId]: rosterB },
    };
  }, [selected, players, roster]);

  const scoring = useMatchScoring(matchId, matchConfig);
  const [state, setState] = useState(null);
  const [localLog, setLocalLog] = useState([]);
  const [wicketModal, setWicketModal] = useState(false);
  const [runOutHow, setRunOutHow] = useState(null); // pending run-out dismissal type

  /* Rebuild engine state whenever server events or queue change. */
  const rebuild = useCallback(async () => {
    if (!matchId || !matchConfig) { setState(null); return; }
    try {
      const s = await buildState(matchId, matchConfig, scoring.serverEvents);
      setState(s);
      setLocalLog(await allForMatch(matchId).catch(() => []));
    } catch { /* engine fold error — keep last state */ }
  }, [matchId, matchConfig, scoring.serverEvents]);

  useEffect(() => { rebuild(); }, [rebuild, scoring.queue]);

  const inn = state?.innings?.[state.currentInnings] ?? null;
  const striker = inn?.batters?.[inn.strikerId];
  const nonStriker = inn?.batters?.[inn.nonStrikerId];
  const bowlerStats = inn?.bowlerId ? inn.bowlers[inn.bowlerId] : null;
  const displayName = useCallback(
    (id) => (id && matchConfig?.batting ? (matchConfig.batting[inn?.battingTeamId]?.find((p) => p.id === id)?.name
      || matchConfig.batting[inn?.bowlingTeamId]?.find((p) => p.id === id)?.name
      || id) : id || "—"),
    [matchConfig, inn?.battingTeamId, inn?.bowlingTeamId]
  );

  const submitWicket = (howOut, batterId) => {
    pushDelivery({
      runs: 0,
      wicket: { howOut, ...(batterId ? { batterId } : {}) },
    });
    setWicketModal(false);
    setRunOutHow(null);
  };

  const pushDelivery = async (opts) => {
    try {
      const ev = flatten(makeDeliveryEvent({ ...opts, eventId: newEventId() }));
      await scoring.pushEvent(ev);
      rebuild();
    } catch { /* validation error: engine threw — button just does nothing */ }
  };

  const pushControl = async (event) => {
    await scoring.pushEvent({ ...event, eventId: newEventId() });
    rebuild();
  };

  const undo = async () => {
    // Undo removes the newest LOCAL UNSYNCED event (pre-sync mistakes).
    // Synced events are immutable — those corrections go through the
    // audit-preserving corrections API and a notice explains that.
    const mine = await allForMatch(matchId).catch(() => []);
    const last = mine[mine.length - 1];
    if (!last) return;
    if (last.status === "synced" || last.status === "syncing") {
      setUndoNotice(last);
      return;
    }
    const removed = await deleteUnsynced(last.eventId).catch(() => false);
    if (removed) {
      scoring.refreshCounts();
      rebuild();
    }
  };

  const [undoNotice, setUndoNotice] = useState(null);

  const lastSix = useMemo(() => {
    return (localLog || [])
      .slice(-6)
      .map((r) => {
        if (r.type !== "DELIVERY") return { tag: r.type === "CHANGE_BOWLER" ? `${r.bowlerId} 🎳` : "↺", id: r.eventId };
        const tag = r.wicket ? "W" : String((r.runs ?? 0) + (r.extraRuns ?? 0));
        return { tag, extra: r.extra, id: r.eventId };
      });
  }, [localLog]);

  const pendingBadge =
    scoring.queue.pending + scoring.queue.syncing + scoring.queue.failed > 0;

  const btn = "rounded-2xl font-display text-3xl font-bold py-5 transition active:scale-95 select-none";

  /* ---------- match picker ---------- */
  if (!matchId) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold md:text-4xl">
            LIVE <span className="text-cyan">SCORING</span>
          </h1>
          <p className="mt-1 text-sm text-white/50">
            Choose a match to score. <span className="bn">স্কোর করার জন্য ম্যাচ বেছে নিন।</span>
          </p>
        </div>
        {matchesStatus === "error" && (
          <div className="flex items-start gap-3 rounded-xl border border-flame/40 bg-flame/10 px-4 py-3 text-sm text-flame/90">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>Cannot read <code className="text-cyan">matches</code> — create matches in Match Management and/or deploy firestore.rules.</span>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((m) => (
            <button
              key={m.id}
              onClick={() => setMatchId(m.id)}
              className="broadcast-card rounded-2xl p-5 text-left transition hover:border-cyan/50"
            >
              <div className="text-xs font-bold tracking-wider text-white/45">{m.matchDate || "—"} · {m.venue || "—"}</div>
              <div className="mt-1 font-display text-xl font-bold">{m.title || `${m.teamAId} vs ${m.teamBId}`}</div>
              <div className="mt-1 text-xs text-white/50">
                {(Number(m.overs) || 20)} overs · {m.ballType || "—"} · {m.status || "scheduled"}
              </div>
            </button>
          ))}
          {matchesStatus === "ok" && matches.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/15 px-4 py-10 text-center text-sm text-white/45 sm:col-span-2 lg:col-span-3">
              No matches yet — create one in Match Management first.
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ---------- scoring panel ---------- */
  return (
    <div className="space-y-5 pb-8">
      {/* Header + sync status */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl font-bold md:text-3xl">
              {selected?.title || "Match"}
            </h1>
            <button onClick={() => setMatchId(null)} className="text-xs font-bold text-cyan hover:underline">
              ← switch match
            </button>
          </div>
          <div className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${scoring.online ? "bg-emerald-500/15 text-emerald-300" : "bg-flame/15 text-flame"}`}>
            {scoring.online ? <Wifi size={14} /> : <WifiOff size={14} />}
            {scoring.online ? "ONLINE" : "OFFLINE — scoring continues"}
          </div>
        </div>

        {/* Pending sync indicator */}
        <div className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-2.5 text-xs ${
          scoring.queue.failed > 0
            ? "border-red-400/40 bg-red-500/10 text-red-200"
            : pendingBadge
            ? "border-flame/40 bg-flame/10 text-flame/90"
            : "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
        }`}>
          {scoring.queue.failed > 0 ? <AlertCircle size={14} /> : pendingBadge ? <CloudUpload size={14} /> : <CheckCircle2 size={14} />}
          <span className="font-bold tracking-wider">SYNC:</span>
          <span>{scoring.queue.pending} pending</span>
          <span>{scoring.queue.syncing} syncing</span>
          <span>{scoring.queue.synced} synced</span>
          <span className={scoring.queue.failed > 0 ? "font-extrabold" : ""}>{scoring.queue.failed} failed</span>
          <button
            onClick={() => scoring.syncNow()}
            className="ml-auto flex items-center gap-1 rounded-lg border border-white/20 px-2 py-1 font-bold text-white/80 hover:text-cyan"
          >
            <RefreshCw size={12} /> RETRY NOW
          </button>
        </div>

        {scoring.lastError && (
          <div className="flex items-start gap-2 rounded-xl border border-flame/40 bg-flame/10 px-4 py-2.5 text-xs text-flame/90">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            {scoring.lastError}
          </div>
        )}
      </div>

      {/* Undo notice (server corrections) */}
      {undoNotice && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-cyan/40 bg-cyan/10 px-4 py-3 text-xs text-cyan">
          <AlertCircle size={14} />
          Last event is already on the server. Events are immutable — corrections go through the
          audit-preserving corrections API (Cloud Run) or can be marked via the Broadcast panel.
          <button onClick={() => setUndoNotice(null)} className="ml-auto rounded-lg border border-cyan/40 px-2 py-1 font-bold">OK</button>
        </div>
      )}

      {/* Scoreboard */}
      {inn && (
        <div className="broadcast-card glow-cyan rounded-2xl p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className={`rounded-md px-2 py-1 text-[11px] font-extrabold tracking-widest ${inn.completed ? "bg-white/10 text-white/70" : "bg-flame text-navy"}`}>
              {inn.completed ? "INNINGS OVER" : "LIVE"}
            </span>
            <span className="text-xs font-semibold tracking-widest text-white/50">
              INN {state.currentInnings + 1} · {matchConfig.overs} OV
            </span>
          </div>
          <div className="font-display text-5xl font-bold">
            {inn.runs}/{inn.wickets}
            <span className="ml-3 text-lg text-cyan">({formatOvers(inn.legalBalls)} ov)</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 text-sm text-white/60">
            <span>CRR <b className="text-white">{currentRunRate(inn).toFixed(2)}</b></span>
            {state.target && <span>Target <b className="text-white">{state.target}</b></span>}
            {state.target && <span>RRR <b className="text-white">{requiredRunRate(state)?.toFixed(2) ?? "—"}</b></span>}
          </div>
          <div className="mt-3 flex items-center justify-center gap-2" aria-label="Recent deliveries">
            {lastSix.length === 0 && <span className="text-xs text-white/30">No deliveries yet</span>}
            {lastSix.map((b) => (
              <span key={b.id} className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold ${
                b.tag === "W" ? "bg-red-500 text-white" : ["4", "5", "6"].includes(b.tag) ? "bg-flame text-navy" : "bg-white/10 text-white"
              }`}>
                {b.extra === "wide" ? "wd" : b.extra === "noball" ? "nb" : b.extra === "bye" ? "b" : b.extra === "legbye" ? "lb" : b.tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {state?.result && (
        <div className="rounded-2xl border border-cyan/50 bg-cyan/10 px-5 py-4 text-center font-display text-2xl font-bold text-cyan">
          {state.result.text}
        </div>
      )}

      {/* Players — compact cards */}
      {inn && (
        <div className="grid grid-cols-3 gap-2">
          {[
            { k: "STRIKER", id: inn.strikerId, s: striker ? `${striker.runs} (${striker.balls})` : "—", tone: "text-cyan" },
            { k: "NON-STR", id: inn.nonStrikerId, s: nonStriker ? `${nonStriker.runs} (${nonStriker.balls})` : "—", tone: "text-white/70" },
            { k: "BOWLER", id: inn.bowlerId, s: bowlerStats ? `${formatOvers(bowlerStats.balls)}-${bowlerStats.runs}-${bowlerStats.wickets}` : "—", tone: "text-flame" },
          ].map((c) => (
            <div key={c.k} className="broadcast-card rounded-xl p-3 text-center">
              <div className={`text-[10px] font-extrabold tracking-widest ${c.tone}`}>{c.k}</div>
              <div className="truncate font-display text-lg font-bold" title={c.id}>{c.id ? displayName(c.id) : "—"}</div>
              <div className="text-[11px] text-white/50">{c.s}</div>
            </div>
          ))}
        </div>
      )}

      {/* Controls */}
      <div className="broadcast-card rounded-2xl p-4">
        <div className="mb-3 flex gap-2">
          <button onClick={undo} disabled={(scoring.queue.pending + scoring.queue.syncing + scoring.queue.failed) === 0}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/20 py-2.5 text-sm font-bold text-white/80 hover:border-cyan hover:text-cyan disabled:opacity-40">
            <Undo2 size={15} /> UNDO
          </button>
          <button onClick={() => pushControl({ type: "SWAP_BATTERS" })}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/20 py-2.5 text-sm font-bold text-white/80 hover:border-cyan hover:text-cyan">
            <ArrowLeftRight size={15} /> SWAP
          </button>
          <button onClick={() => scoring.refreshCounts()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/20 px-3 py-2.5 text-sm font-bold text-white/80 hover:border-cyan hover:text-cyan">
            <ListChecks size={15} />
          </button>
        </div>

        {/* Bowler select */}
        <div className="mb-3">
          <div className="mb-1 text-[10px] font-extrabold tracking-widest text-white/50">
            BOWLER · {matchConfig.teams.find((t) => t.id === inn?.bowlingTeamId)?.name || matchConfig.teams[1].name}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {matchConfig?.batting?.[inn?.bowlingTeamId || matchConfig.teams[1]?.id]?.map((p) => (
              <button key={p.id}
                onClick={() => pushControl({ type: "CHANGE_BOWLER", bowlerId: p.id })}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${inn?.bowlerId === p.id ? "bg-flame text-navy" : "border border-white/20 text-white/70 hover:text-cyan"}`}>
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* RUNS — large touch targets */}
        <div className="grid grid-cols-4 gap-2">
          {[0, 1, 2, 3, 4, 5, 6].map((r) => (
            <motion.button key={r} whileTap={{ scale: 0.9 }}
              onClick={() => pushDelivery({ runs: r })}
              className={`${btn} ${r === 4 || r === 6 ? "bg-flame text-navy" : r === 0 ? "bg-white/10 text-white" : "bg-cyan text-navy"}`}>
              {r}
            </motion.button>
          ))}
          {/* Wicket button in the run grid for one-handed reach */}
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setWicketModal(true)}
            className={`${btn} flex items-center justify-center bg-red-500 text-base text-white`}>
            <Zap size={20} className="mr-1" /> WKT
          </motion.button>
        </div>

        {/* EXTRAS */}
        <div className="mt-2 grid grid-cols-2 gap-2">
          {[
            { label: "WIDE +1", opts: { extra: "wide" }, tone: "border-cyan/50 text-cyan" },
            { label: "NO BALL", opts: { extra: "noball", runs: 0 }, tone: "border-cyan/50 text-cyan" },
            { label: "BYE +1", opts: { extra: "bye", runs: 1 }, tone: "border-white/25 text-white/80" },
            { label: "LEG BYE +1", opts: { extra: "legbye", runs: 1 }, tone: "border-white/25 text-white/80" },
          ].map((x) => (
            <motion.button key={x.label} whileTap={{ scale: 0.95 }}
              onClick={() => pushDelivery(x.opts)}
              className={`rounded-xl border py-3.5 text-sm font-extrabold ${x.tone}`}>
              {x.label}
            </motion.button>
          ))}
        </div>

        {/* Innings controls */}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <motion.button whileTap={{ scale: 0.95 }}
            onClick={() => pushDelivery({ runs: 0, endInnings: true })}
            className="flex items-center justify-center gap-2 rounded-xl border border-flame/60 py-3.5 text-sm font-extrabold text-flame">
            <Flag size={15} /> END INNINGS
          </motion.button>
          {state?.innings?.[0]?.completed && !state?.target && (
            <motion.button whileTap={{ scale: 0.95 }}
              onClick={() => pushControl({ type: "START_INNINGS" })}
              className="flex items-center justify-center gap-2 rounded-xl bg-cyan py-3.5 text-sm font-extrabold text-navy">
              <Play size={15} /> START 2nd INNINGS
            </motion.button>
          )}
        </div>
      </div>

      {/* Wicket modal */}
      {wicketModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <div className="absolute inset-0 bg-black/70" onClick={() => setWicketModal(false)} />
          <div className="broadcast-card relative max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl p-5">
            <h3 className="mb-3 font-display text-2xl font-bold">
              {runOutHow ? <>WHO IS <span className="text-red-400">OUT?</span></> : <>WICKET <span className="text-red-400">TYPE</span></>}
            </h3>
            {runOutHow ? (
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => submitWicket(runOutHow, inn?.strikerId)}
                  className="rounded-xl border border-red-400/60 bg-red-500/10 px-3 py-4 text-sm font-bold text-red-200">
                  <div className="truncate">{displayName(inn?.strikerId)}</div>
                  <div className="text-[10px] font-normal text-white/40">striker</div>
                </button>
                <button onClick={() => submitWicket(runOutHow, inn?.nonStrikerId)}
                  className="rounded-xl border border-red-400/60 bg-red-500/10 px-3 py-4 text-sm font-bold text-red-200">
                  <div className="truncate">{displayName(inn?.nonStrikerId)}</div>
                  <div className="text-[10px] font-normal text-white/40">non-striker</div>
                </button>
                <button onClick={() => setRunOutHow(null)}
                  className="col-span-2 rounded-xl border border-white/15 px-3 py-2 text-xs font-bold text-white/60">
                  ← back
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {DISMISSALS.map((dk) => (
                  <button key={dk}
                    onClick={() => {
                      if (dk === "run_out") { setRunOutHow(dk); return; }
                      submitWicket(dk);
                    }}
                    className="rounded-xl border border-white/15 px-3 py-3 text-sm font-bold text-white/80 transition hover:border-red-400 hover:text-red-300">
                    {DISMISSAL_LABELS[dk]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Queue log */}
      <div className="broadcast-card rounded-2xl p-4">
        <h3 className="mb-2 flex items-center gap-2 font-display text-lg font-bold">
          <CloudUpload size={16} className="text-cyan" /> EVENT QUEUE
          <span className="text-xs font-normal text-white/40">({scoring.queue.total} on this device — never discarded)</span>
        </h3>
        <div className="max-h-44 overflow-y-auto rounded-xl bg-navy/70 p-3 font-mono text-[10px] leading-relaxed text-white/60">
          {localLog.length === 0 ? "Queue empty." : [...localLog].reverse().slice(0, 30).map((r) => (
            <div key={r.eventId} className={r.status === "failed" ? "text-red-300" : r.status === "synced" ? "text-emerald-300/70" : "text-flame"}>
              #{r.seq} {r.type}{r.type === "DELIVERY" ? ` r=${r.runs}${r.extra ? ` ${r.extra}` : ""}${r.wicket ? ` W:${r.wicket.howOut}` : ""}` : r.bowlerId ? ` bowler=${r.bowlerId}` : ""}
              {" "}→ {r.status}{r.status === "failed" ? ` (${r.lastError?.slice(0, 40)})` : ""}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
