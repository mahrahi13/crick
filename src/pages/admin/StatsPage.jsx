import React, { useMemo, useState } from "react";
import { AlertCircle, RefreshCw, BarChart3, Zap } from "lucide-react";
import { useStandings } from "../../hooks/useStandings.js";

const TH = "px-3 py-2 text-left text-[10px] font-extrabold uppercase tracking-widest text-white/40";
const TD = "px-3 py-2 text-sm";

export default function StatsPage() {
  const [tab, setTab] = useState("batting"); // batting | bowling
  const { status, playerStats, players } = useStandings(null);

  const pName = (id) => players.find((p) => p.id === id)?.name || id;
  const pTeam = (id) => players.find((p) => p.id === id)?.teamId || null;

  const battingBoard = useMemo(() =>
    [...playerStats].filter((p) => p.batting.balls > 0)
      .sort((a, b) => b.batting.runs - a.batting.runs || b.batting.strikeRate - a.batting.strikeRate)
      .slice(0, 20),
  [playerStats]);

  const bowlingBoard = useMemo(() =>
    [...playerStats].filter((p) => p.bowling.balls > 0)
      .sort((a, b) => b.bowling.wickets - a.bowling.wickets || a.bowling.economy - b.bowling.economy)
      .slice(0, 20),
  [playerStats]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold md:text-4xl">
          PLAYER <span className="text-cyan">STATISTICS</span>
        </h1>
        <p className="mt-1 text-sm text-white/50">
          Tournament leaderboards, computed from every delivery. <span className="bn">প্রতিটি বল থেকে হিসাব করা পরিসংখ্যান।</span>
        </p>
      </div>

      {status === "error" && (
        <div className="flex items-start gap-3 rounded-xl border border-flame/40 bg-flame/10 px-4 py-3 text-sm text-flame/90">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>Cannot read matches — deploy <code className="text-cyan">firestore.rules</code> to compute statistics.</span>
        </div>
      )}
      {status === "loading" && (
        <div className="flex items-center gap-2 text-sm text-white/50">
          <RefreshCw size={15} className="animate-spin" /> Aggregating every innings through the scoring engine…
        </div>
      )}

      {status === "ok" && (
        <>
          <div className="flex gap-2">
            {[{ k: "batting", label: "BATTING", icon: BarChart3 }, { k: "bowling", label: "BOWLING", icon: Zap }].map((t) => (
              <button key={t.k} onClick={() => setTab(t.k)}
                className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${tab === t.k ? "bg-cyan text-navy" : "border border-white/15 text-white/70 hover:text-cyan"}`}>
                <t.icon size={15} /> {t.label}
              </button>
            ))}
          </div>

          {tab === "batting" ? (
            <div className="broadcast-card overflow-x-auto rounded-2xl">
              <table className="w-full min-w-[640px]">
                <thead>
                  <tr className="border-b border-white/10 bg-navy-2/60">
                    <th className={TH}>#</th><th className={TH}>Player</th><th className={TH}>Team</th>
                    <th className={TH}>Runs</th><th className={TH}>HS</th><th className={TH}>Avg</th>
                    <th className={TH}>SR</th><th className={TH}>50s/100s</th>
                  </tr>
                </thead>
                <tbody>
                  {battingBoard.length === 0 && (
                    <tr><td colSpan={8} className={`${TD} py-8 text-center text-white/45`}>No batting yet — score a match to populate the leaderboard.</td></tr>
                  )}
                  {battingBoard.map((p, i) => (
                    <tr key={p.playerId} className="border-b border-white/5">
                      <td className={`${TD} text-white/40`}>{i + 1}</td>
                      <td className={`${TD} font-bold ${i === 0 ? "text-cyan" : ""}`}>{pName(p.playerId)}</td>
                      <td className={`${TD} text-white/50`}>{pTeam(p.playerId) || "—"}</td>
                      <td className={`${TD} font-display text-base font-bold`}>{p.batting.runs}</td>
                      <td className={TD}>{p.batting.best}</td>
                      <td className={TD}>{p.batting.average.toFixed(1)}</td>
                      <td className={TD}>{p.batting.strikeRate.toFixed(1)}</td>
                      <td className={TD}>{p.batting.fifties}/{p.batting.hundreds}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="broadcast-card overflow-x-auto rounded-2xl">
              <table className="w-full min-w-[640px]">
                <thead>
                  <tr className="border-b border-white/10 bg-navy-2/60">
                    <th className={TH}>#</th><th className={TH}>Player</th><th className={TH}>Team</th>
                    <th className={TH}>Overs</th><th className={TH}>Runs</th><th className={TH}>Wkts</th>
                    <th className={TH}>Best</th><th className={TH}>Econ</th>
                  </tr>
                </thead>
                <tbody>
                  {bowlingBoard.length === 0 && (
                    <tr><td colSpan={8} className={`${TD} py-8 text-center text-white/45`}>No bowling yet — score a match to populate the leaderboard.</td></tr>
                  )}
                  {bowlingBoard.map((p, i) => (
                    <tr key={p.playerId} className="border-b border-white/5">
                      <td className={`${TD} text-white/40`}>{i + 1}</td>
                      <td className={`${TD} font-bold ${i === 0 ? "text-cyan" : ""}`}>{pName(p.playerId)}</td>
                      <td className={`${TD} text-white/50`}>{pTeam(p.playerId) || "—"}</td>
                      <td className={TD}>{Math.floor(p.bowling.balls / 6)}.{p.bowling.balls % 6}</td>
                      <td className={TD}>{p.bowling.runs}</td>
                      <td className={`${TD} font-display text-base font-bold text-cyan`}>{p.bowling.wickets}</td>
                      <td className={TD}>{p.bowling.best || "—"}</td>
                      <td className={TD}>{p.bowling.economy.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="text-[11px] text-white/40">
            Batting average = runs / dismissals (not-out innings hold the average up). Best bowling = wickets, then fewest runs conceded.
          </p>
        </>
      )}
    </div>
  );
}
