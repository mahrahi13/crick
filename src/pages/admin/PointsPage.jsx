import React, { useMemo, useState } from "react";
import { AlertCircle, Trophy, RefreshCw } from "lucide-react";
import { useStandings } from "../../hooks/useStandings.js";
import { useCollection } from "../../hooks/useCollection.js";

export default function PointsPage() {
  const { docs: tournaments } = useCollection("tournaments", { max: 100 });
  const [tournamentId, setTournamentId] = useState("");
  const { status, standings, teams, matches, states } = useStandings(tournamentId || null);

  const teamName = (id) => teams.find((t) => t.id === id)?.name || id;
  const results = useMemo(
    () => Object.values(states).filter((s) => s?.result).map((s) => s.result.text),
    [states]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold md:text-4xl">
            POINTS <span className="text-cyan">TABLE</span>
          </h1>
          <p className="mt-1 text-sm text-white/50">
            Standings with Net Run Rate. <span className="bn">নেট রান রেট সহ পয়েন্ট টেবিল।</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={tournamentId} onChange={(e) => setTournamentId(e.target.value)}
            className="rounded-xl border border-white/15 bg-navy-2 px-3 py-2 text-sm font-semibold outline-none focus:border-cyan">
            <option value="">All tournaments</option>
            {tournaments.map((t) => <option key={t.id} value={t.id}>{t.name || t.id}</option>)}
          </select>
        </div>
      </div>

      {status === "error" && (
        <div className="flex items-start gap-3 rounded-xl border border-flame/40 bg-flame/10 px-4 py-3 text-sm text-flame/90">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>Cannot read matches — deploy <code className="text-cyan">firestore.rules</code> to compute standings.</span>
        </div>
      )}
      {status === "loading" && (
        <div className="flex items-center gap-2 text-sm text-white/50">
          <RefreshCw size={15} className="animate-spin" /> Folding all match deliveries through the scoring engine…
        </div>
      )}

      {status === "ok" && (
        <>
          <div className="broadcast-card overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[680px]">
              <thead>
                <tr className="border-b border-white/10 bg-navy-2/60">
                  <th className="px-4 py-3 text-left text-[10px] font-extrabold uppercase tracking-widest text-white/40">Team</th>
                  <th className="px-3 py-3 text-center text-[10px] font-extrabold uppercase tracking-widest text-white/40">P</th>
                  <th className="px-3 py-3 text-center text-[10px] font-extrabold uppercase tracking-widest text-white/40">W</th>
                  <th className="px-3 py-3 text-center text-[10px] font-extrabold uppercase tracking-widest text-white/40">L</th>
                  <th className="px-3 py-3 text-center text-[10px] font-extrabold uppercase tracking-widest text-white/40">Pts</th>
                  <th className="px-3 py-3 text-right text-[10px] font-extrabold uppercase tracking-widest text-white/40">NRR</th>
                </tr>
              </thead>
              <tbody>
                {standings.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-white/45">No scored matches yet — standings appear once matches are played.</td></tr>
                )}
                {standings.map((r, i) => (
                  <tr key={r.teamId} className="border-b border-white/5">
                    <td className="px-4 py-3">
                      <span className={`mr-2 inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-extrabold ${i === 0 && r.points > 0 ? "bg-flame text-navy" : "bg-white/10 text-white/70"}`}>{i + 1}</span>
                      <span className="font-display text-base font-bold">{teamName(r.teamId)}</span>
                    </td>
                    <td className="px-3 py-3 text-center text-sm">{r.played}</td>
                    <td className="px-3 py-3 text-center text-sm font-bold text-emerald-300">{r.won}</td>
                    <td className="px-3 py-3 text-center text-sm">{r.lost}</td>
                    <td className="px-3 py-3 text-center font-display text-lg font-bold text-cyan">{r.points}</td>
                    <td className={`px-3 py-3 text-right text-sm font-bold ${r.nrr >= 0 ? "text-emerald-300" : "text-red-300"}`}>
                      {r.nrr > 0 ? "+" : ""}{r.nrr.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {results.length > 0 && (
            <div className="broadcast-card rounded-2xl p-4">
              <h3 className="mb-2 flex items-center gap-2 font-display text-lg font-bold">
                <Trophy size={16} className="text-flame" /> RECENT RESULTS
              </h3>
              <div className="space-y-1 text-sm text-white/65">
                {results.slice(-8).reverse().map((t, i) => <div key={i}>· {t}</div>)}
              </div>
            </div>
          )}

          <p className="text-[11px] text-white/40">
            NRR = (runs scored / overs faced) − (runs conceded / overs bowled). Teams bowled out are charged their full over quota.
            Win = 2 pts · tie or no result = 1 pt. {matches.length} match{matches.length === 1 ? "" : "es"} considered.
          </p>
        </>
      )}
    </div>
  );
}
