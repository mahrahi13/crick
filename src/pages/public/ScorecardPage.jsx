import React from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Radio, AlertCircle } from "lucide-react";
import PublicLayout from "./PublicLayout.jsx";
import { useOverlayData } from "../../hooks/useOverlayData.js";
import { formatOvers, currentRunRate } from "../../engine/scoringEngine.js";

const TH = "px-3 py-2 text-left text-[10px] font-extrabold uppercase tracking-widest text-white/40";
const TD = "px-3 py-2 text-sm";

/** Full public scorecard — both innings, batting + bowling, extras and FoW. */
export default function ScorecardPage() {
  const { matchId } = useParams();
  const { match, state, roster, teamNames } = useOverlayData(matchId);

  const pName = (id) => (id ? roster[id]?.name || id : "—");
  const tName = (id) => teamNames[id] || id || "—";

  return (
    <PublicLayout>
      <div className="mb-4 flex items-center gap-3 text-sm">
        <Link to={`/live/${matchId}`} className="flex items-center gap-1 font-bold text-cyan hover:underline">
          <ArrowLeft size={14} /> Live page
        </Link>
        <Link to="/live" className="flex items-center gap-1 font-bold text-white/50 hover:text-cyan">
          All matches
        </Link>
        {match && (match.status || "").toLowerCase() === "live" && (
          <span className="ml-auto flex items-center gap-1.5 rounded-full bg-flame px-3 py-1 text-[11px] font-extrabold tracking-widest text-navy">
            <Radio size={12} className="animate-pulse" /> LIVE
          </span>
        )}
      </div>

      {!match ? (
        <div className="flex items-start gap-3 rounded-xl border border-flame/40 bg-flame/10 px-4 py-3 text-sm text-flame/90">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>Match not found, or public reads are blocked — deploy <code className="text-cyan">firestore.rules</code>.</span>
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold md:text-3xl">
              {match.title || `${tName(match.teamAId)} vs ${tName(match.teamBId)}`} <span className="text-cyan">— SCORECARD</span>
            </h1>
            <p className="mt-1 text-sm text-white/50">
              {(Number(match.overs) || 20)} overs · {match.ballType || "cricket"} · {match.venue || "—"} · {match.matchDate || ""}
            </p>
          </div>

          {state?.result && (
            <div className="rounded-2xl border border-cyan/50 bg-cyan/10 px-5 py-4 text-center font-display text-xl font-bold text-cyan">
              {state.result.text}
            </div>
          )}

          {!state ? (
            <div className="broadcast-card rounded-2xl px-5 py-10 text-center text-sm text-white/45">
              No deliveries recorded yet — the scorecard fills in live as the match is scored.
            </div>
          ) : (
            state.innings.map((inn, i) => <InningsCard key={i} inn={inn} idx={i} pName={pName} tName={tName} />)
          )}
        </div>
      )}
    </PublicLayout>
  );
}

function InningsCard({ inn, idx, pName, tName }) {
  const didBat = inn.battingOrder.filter((id) => inn.batters[id]);
  const dnb = inn.battingOrder.slice(Math.max(didBat.length, inn.nextBatterIndex ?? didBat.length));
  const extrasTotal = inn.extras.wides + inn.extras.noBalls + inn.extras.byes + inn.extras.legByes + inn.extras.penalty;
  const bowlerIds = Object.keys(inn.bowlers);

  return (
    <section className="broadcast-card overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-navy-2/60 px-5 py-3">
        <div className="font-display text-xl font-bold">
          {tName(inn.battingTeamId)} <span className="text-white/40">— innings {idx + 1}</span>
        </div>
        <div className="font-display text-2xl font-bold text-cyan">
          {inn.runs}/{inn.wickets}
          <span className="ml-2 text-sm text-white/50">({formatOvers(inn.legalBalls)} ov · CRR {currentRunRate(inn).toFixed(2)})</span>
        </div>
      </div>

      {/* Batting */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px]">
          <thead>
            <tr className="border-b border-white/10">
              <th className={TH}>Batter</th><th className={TH}>How out</th>
              <th className={`${TD} text-right font-extrabold`}>R</th>
              <th className={`${TD} text-right font-extrabold`}>B</th>
              <th className={`${TD} text-right font-extrabold`}>4s</th>
              <th className={`${TD} text-right font-extrabold`}>6s</th>
              <th className={`${TD} text-right font-extrabold`}>SR</th>
            </tr>
          </thead>
          <tbody>
            {didBat.map((id) => {
              const b = inn.batters[id];
              const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : "—";
              return (
                <tr key={id} className="border-b border-white/5">
                  <td className={`${TD} font-bold ${inn.strikerId === id && !inn.completed ? "text-cyan" : ""}`}>{pName(id)}</td>
                  <td className={`${TD} text-white/50`}>{b.out ? (b.howOut || "out") : "not out"}</td>
                  <td className={`${TD} text-right font-bold`}>{b.runs}</td>
                  <td className={`${TD} text-right`}>{b.balls}</td>
                  <td className={`${TD} text-right`}>{b.fours}</td>
                  <td className={`${TD} text-right`}>{b.sixes}</td>
                  <td className={`${TD} text-right text-white/70`}>{sr}</td>
                </tr>
              );
            })}
            {didBat.length === 0 && (
              <tr><td colSpan={7} className={`${TD} text-center text-white/40`}>No batters yet.</td></tr>
            )}
            <tr className="border-b border-white/10 bg-navy/50">
              <td className={`${TD} font-bold`}>Extras</td>
              <td className={`${TD} text-xs text-white/50`}>
                (wd {inn.extras.wides} · nb {inn.extras.noBalls} · b {inn.extras.byes} · lb {inn.extras.legByes} · pen {inn.extras.penalty})
              </td>
              <td className={`${TD} text-right font-bold`}>{extrasTotal}</td>
              <td colSpan={4} />
            </tr>
            <tr className="border-b border-white/10 bg-cyan/5">
              <td className={`${TD} font-display text-base font-bold`}>TOTAL</td>
              <td className={`${TD} text-xs text-white/50`}>
                {inn.completed
                  ? inn.wickets >= inn.maxWickets ? "all out" : "overs completed"
                  : `${inn.wickets} wickets in hand`}
              </td>
              <td className={`${TD} text-right font-display text-base font-bold text-cyan`}>{inn.runs}</td>
              <td colSpan={4} />
            </tr>
          </tbody>
        </table>
      </div>

      {dnb.length > 0 && (
        <div className="px-5 py-2 text-xs text-white/45">
          <b className="text-white/60">Did not bat:</b> {dnb.map(pName).join(", ")}
        </div>
      )}

      {inn.fallOfWickets.length > 0 && (
        <div className="border-t border-white/5 px-5 py-2 text-xs text-white/50">
          <b className="text-white/60">Fall of wickets:</b>{" "}
          {inn.fallOfWickets.map((f) => `${f.wicketNo}-${f.runs} (${pName(f.batterId)}, ${f.over} ov)`).join(", ")}
        </div>
      )}

      {/* Bowling */}
      {bowlerIds.length > 0 && (
        <div className="overflow-x-auto border-t border-white/10">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr className="border-b border-white/10 bg-navy-2/40">
                <th className={TH}>Bowler</th>
                <th className={`${TD} text-right font-extrabold`}>O</th>
                <th className={`${TD} text-right font-extrabold`}>R</th>
                <th className={`${TD} text-right font-extrabold`}>W</th>
                <th className={`${TD} text-right font-extrabold`}>Econ</th>
                <th className={`${TD} text-right font-extrabold`}>Wd</th>
                <th className={`${TD} text-right font-extrabold`}>Nb</th>
              </tr>
            </thead>
            <tbody>
              {bowlerIds.map((id) => {
                const b = inn.bowlers[id];
                const econ = b.balls > 0 ? ((b.runs / b.balls) * 6).toFixed(2) : "—";
                return (
                  <tr key={id} className="border-b border-white/5">
                    <td className={`${TD} font-bold ${inn.bowlerId === id && !inn.completed ? "text-flame" : ""}`}>{pName(id)}</td>
                    <td className={`${TD} text-right`}>{formatOvers(b.balls)}</td>
                    <td className={`${TD} text-right`}>{b.runs}</td>
                    <td className={`${TD} text-right font-bold text-cyan`}>{b.wickets}</td>
                    <td className={`${TD} text-right text-white/70`}>{econ}</td>
                    <td className={`${TD} text-right`}>{b.wides}</td>
                    <td className={`${TD} text-right`}>{b.noBalls}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
