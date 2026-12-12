import React, { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Radio, ArrowLeft, FileText, AlertCircle } from "lucide-react";
import PublicLayout from "./PublicLayout.jsx";
import { useOverlayData } from "../../hooks/useOverlayData.js";
import { formatOvers, currentRunRate, requiredRunRate } from "../../engine/scoringEngine.js";

/**
 * Public live scoreboard for one match — realtime, read-only, no login.
 * Same data channel as the OBS overlay, presented as a fan-facing page.
 */
export default function LiveMatchPage() {
  const { matchId } = useParams();
  const { match, state, deliveries, roster, teamNames, flash, clearFlash } = useOverlayData(matchId);

  /* auto-dismiss the boundary celebration */
  useEffect(() => {
    if (!flash) return undefined;
    const t = setTimeout(clearFlash, 5000);
    return () => clearTimeout(t);
  }, [flash, clearFlash]);

  const inn = state?.innings?.[state.currentInnings] ?? null;
  const striker = inn?.batters?.[inn.strikerId];
  const nonStriker = inn?.batters?.[inn.nonStrikerId];
  const bowlerStats = inn?.bowlerId ? inn.bowlers[inn.bowlerId] : null;
  const pName = (id) => (id ? roster[id]?.name || id : "—");
  const tName = (id) => teamNames[id] || id || "—";

  const last6 = [...deliveries]
    .sort((a, b) => (a.clientSeq ?? 0) - (b.clientSeq ?? 0))
    .filter((d) => d.type === "DELIVERY")
    .slice(-6);

  return (
    <PublicLayout>
      <div className="mb-4 flex items-center gap-3 text-sm">
        <Link to="/live" className="flex items-center gap-1 font-bold text-cyan hover:underline">
          <ArrowLeft size={14} /> All matches
        </Link>
        {matchId && (
          <Link to={`/scorecard/${matchId}`} className="ml-auto flex items-center gap-1.5 rounded-lg bg-cyan px-3 py-1.5 text-xs font-bold text-navy hover:bg-white">
            <FileText size={13} /> FULL SCORECARD
          </Link>
        )}
      </div>

      {!match ? (
        <div className="flex items-start gap-3 rounded-xl border border-flame/40 bg-flame/10 px-4 py-3 text-sm text-flame/90">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>
            {match ? "" : "Match not found, or public reads are blocked — deploy "}
            <code className="text-cyan">firestore.rules</code>
            <span>{match ? "" : " to let fans see live scores."}</span>
          </span>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="font-display text-2xl font-bold md:text-3xl">
                {match.title || `${tName(match.teamAId)} vs ${tName(match.teamBId)}`}
              </h1>
              <p className="mt-1 text-sm text-white/50">
                {(Number(match.overs) || 20)} overs · {match.ballType || "cricket"} · {match.venue || "—"} · {match.matchDate || ""}
              </p>
            </div>
            {(match.status || "").toLowerCase() === "live" && (
              <span className="flex items-center gap-1.5 rounded-full bg-flame px-3 py-1.5 text-xs font-extrabold tracking-widest text-navy">
                <Radio size={13} className="animate-pulse" /> LIVE
              </span>
            )}
          </div>

          {state?.result && (
            <div className="rounded-2xl border border-cyan/50 bg-cyan/10 px-5 py-4 text-center font-display text-xl font-bold text-cyan">
              {state.result.text}
            </div>
          )}

          {/* Scoreboard */}
          {inn ? (
            <motion.div layout className="broadcast-card glow-cyan rounded-2xl p-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-[0.25em] text-cyan/80">
                    {tName(inn.battingTeamId)} — innings {state.currentInnings + 1}
                  </div>
                  <div className="mt-1 font-display text-5xl font-bold leading-none md:text-6xl">
                    {inn.runs}/{inn.wickets}
                    <span className="ml-3 text-xl text-cyan">({formatOvers(inn.legalBalls)} ov)</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-5 text-sm text-white/60">
                    <span>CRR <b className="text-white">{currentRunRate(inn).toFixed(2)}</b></span>
                    {state.target && <span>Target <b className="text-white">{state.target}</b></span>}
                    {state.target && <span>RRR <b className="text-flame">{requiredRunRate(state)?.toFixed(2) ?? "—"}</b></span>}
                    <span>Extras <b className="text-white">{inn.extras.wides + inn.extras.noBalls + inn.extras.byes + inn.extras.legByes + inn.extras.penalty}</b></span>
                  </div>
                </div>
                {/* recent balls */}
                <div className="flex items-center gap-1.5">
                  {last6.length === 0 && <span className="text-xs text-white/30">No deliveries yet</span>}
                  {last6.map((d) => {
                    const tag = d.wicket ? "W"
                      : d.extra === "wide" ? "wd"
                      : d.extra === "noball" ? "nb"
                      : d.extra === "bye" ? "b"
                      : d.extra === "legbye" ? "lb"
                      : String(d.runs ?? 0);
                    return (
                      <span key={d.eventId} className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-extrabold ${
                        d.wicket ? "bg-red-500 text-white" : (d.runs === 4 || d.runs === 6) ? "bg-flame text-navy" : "bg-white/10 text-white"
                      }`}>{tag}</span>
                    );
                  })}
                </div>
              </div>

              {/* at the crease */}
              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                {[
                  { k: "BATTING", n: pName(inn.strikerId), s: striker ? `${striker.runs} (${striker.balls})` : "—", tone: "text-cyan" },
                  { k: "NON-STRIKER", n: pName(inn.nonStrikerId), s: nonStriker ? `${nonStriker.runs} (${nonStriker.balls})` : "—", tone: "text-white/70" },
                  { k: "BOWLING", n: pName(inn.bowlerId), s: bowlerStats ? `${formatOvers(bowlerStats.balls)}-${bowlerStats.runs}-${bowlerStats.wickets}` : "—", tone: "text-flame" },
                ].map((c) => (
                  <div key={c.k} className="rounded-xl border border-white/10 bg-navy/60 p-3">
                    <div className={`text-[10px] font-extrabold tracking-widest ${c.tone}`}>{c.k}</div>
                    <div className="truncate font-display text-lg font-bold">{c.n}</div>
                    <div className="text-xs text-white/50">{c.s}</div>
                  </div>
                ))}
              </div>
            </motion.div>
          ) : (
            <div className="broadcast-card rounded-2xl px-5 py-10 text-center text-sm text-white/45">
              {match.status === "completed"
                ? "This match is over — see the full scorecard."
                : "Scoring has not started yet — the scoreboard updates instantly once the first ball is bowled."}
            </div>
          )}

          {flash && (
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
              className="pointer-events-none fixed left-1/2 top-24 z-40 -translate-x-1/2">
              <div className={`rounded-xl bg-gradient-to-br ${
                flash.kind === "WICKET" ? "from-red-600 to-red-800" : flash.kind === "SIX" ? "from-cyan to-blue-500" : "from-flame to-orange-600"
              } px-8 py-3 font-display text-3xl font-bold text-white shadow-2xl`}>
                {flash.kind}!
              </div>
            </motion.div>
          )}
        </div>
      )}
    </PublicLayout>
  );
}
