import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Radio, CalendarDays, AlertCircle, Clock, CheckCircle2, FileText } from "lucide-react";
import PublicLayout from "./PublicLayout.jsx";
import { useCollection } from "../../hooks/useCollection.js";

const STATUS_TONE = {
  live: { label: "LIVE", cls: "bg-flame text-navy", icon: Radio },
  completed: { label: "COMPLETED", cls: "bg-emerald-500/20 text-emerald-300", icon: CheckCircle2 },
  scheduled: { label: "SCHEDULED", cls: "bg-white/10 text-white/60", icon: Clock },
};

export default function LiveListPage() {
  const { docs: matches, status } = useCollection("matches", { orderField: "createdAt", max: 100 });
  const hasRulesError = status === "error";

  const live = matches.filter((m) => (m.status || "").toLowerCase() === "live");
  const others = matches.filter((m) => (m.status || "").toLowerCase() !== "live");

  return (
    <PublicLayout
      title={<>LIVE <span className="text-cyan">SCORES</span></>}
      subtitle="All matches, ball by ball — no login needed. লগইন ছাড়াই লাইভ স্কোর।"
    >
      {hasRulesError && (
        <div className="flex items-start gap-3 rounded-xl border border-flame/40 bg-flame/10 px-4 py-3 text-sm text-flame/90">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>Cannot read matches yet — deploy <code className="text-cyan">firestore.rules</code> so public visitors can see live scores.</span>
        </div>
      )}

      {live.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-bold text-flame">
            <Radio size={18} /> LIVE NOW
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {live.map((m) => (
              <MatchCard key={m.id} m={m} tone="live" />
            ))}
          </div>
        </section>
      )}

      <section className="mb-8">
        <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-bold text-white/70">
          <CalendarDays size={18} className="text-cyan" /> SCHEDULED & COMPLETED
        </h2>
        {matches.length === 0 && !hasRulesError && (
          <div className="rounded-xl border border-dashed border-white/15 px-4 py-10 text-center text-sm text-white/45">
            No matches yet — the admin team is setting up the tournament.
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {others.map((m) => (
            <MatchCard key={m.id} m={m} tone="scheduled" />
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}

function MatchCard({ m, tone }) {
  const meta = STATUS_TONE[m.status?.toLowerCase()] || STATUS_TONE.scheduled;
  const Icon = meta.icon;
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <Link to={`/live/${m.id}`} className="broadcast-card block rounded-2xl p-5 transition hover:border-cyan/50">
        <div className="flex items-center justify-between">
          <span className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-extrabold tracking-widest ${meta.cls}`}>
            <Icon size={12} /> {meta.label}
          </span>
          <span className="text-[11px] text-white/40">{m.matchDate || "—"}</span>
        </div>
        <div className="mt-2 font-display text-xl font-bold leading-tight">
          {m.title || `${m.teamAId || "Team A"} vs ${m.teamBId || "Team B"}`}
        </div>
        <div className="mt-1 text-xs text-white/45">
          {(Number(m.overs) || 20)} overs · {m.ballType || "cricket"} · {m.venue || "venue TBD"}
        </div>
        <div className="mt-3 flex items-center gap-3 text-[11px] font-bold">
          <span className="text-cyan">WATCH LIVE →</span>
          <span className="flex items-center gap-1 text-white/40">
            <FileText size={11} /> scorecard
          </span>
        </div>
      </Link>
    </motion.div>
  );
}
