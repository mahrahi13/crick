import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Trophy, Users, UserRound, CalendarDays, Activity, Radio, Plus,
  LayoutDashboard, TrendingUp, Clock, AlertTriangle, ArrowRight, Zap,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth.js";
import { useCollection } from "../../hooks/useCollection.js";

/* ---------- helpers ---------- */

const statusOf = (m) => m?.status || "scheduled";
const scoreLine = (m) =>
  m?.liveScore ? `${m.liveScore.runs ?? 0}/${m.liveScore.wickets ?? 0}` : "—";

function StatCard({ icon: Icon, label, bn, value, tone, to, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
    >
      <Link
        to={to}
        className="broadcast-card group flex items-center gap-4 rounded-2xl p-5 transition hover:border-cyan/50"
      >
        <div className={`rounded-xl p-3 ${tone}`}>
          <Icon size={26} />
        </div>
        <div className="min-w-0">
          <div className="font-display text-3xl font-bold leading-none">{value}</div>
          <div className="mt-1 truncate text-sm font-semibold text-white/60">{label}</div>
          <div className="bn truncate text-[11px] text-white/35">{bn}</div>
        </div>
      </Link>
    </motion.div>
  );
}

function Panel({ title, icon: Icon, children, actionLabel, actionTo }) {
  return (
    <section className="broadcast-card rounded-2xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-display text-xl font-bold">
          <Icon size={20} className="text-cyan" /> {title}
        </h3>
        {actionTo && (
          <Link to={actionTo} className="flex items-center gap-1 text-xs font-bold text-flame hover:underline">
            {actionLabel} <ArrowRight size={12} />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function EmptyNote({ children }) {
  return (
    <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-6 text-center text-sm text-white/45">
      {children}
    </div>
  );
}

function DbWarning() {
  return (
    <div className="mb-5 flex items-start gap-3 rounded-xl border border-flame/40 bg-flame/10 px-4 py-3 text-sm text-flame/90">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" />
      <span>
        Firestore read failed or permission is denied. This is expected until
        Phase 2 deploys <code className="text-cyan">firestore.rules</code> and seeds
        data to project <code className="text-cyan">chatz-9e762</code>. Counts show
        as em-dashes until then.
      </span>
    </div>
  );
}

/* ---------- dashboard ---------- */

export default function Dashboard() {
  const { user } = useAuth();
  const tournaments = useCollection("tournaments", { max: 100 });
  const teams = useCollection("teams", { max: 200 });
  const players = useCollection("players", { max: 300 });
  const matches = useCollection("matches", { orderField: "createdAt", max: 200 });
  const activity = useCollection("activity_logs", { orderField: "createdAt", max: 8 });

  const anyError = [tournaments, teams, players, matches].some((c) => c.status === "error");

  const m = matches.docs;
  const live = m.filter((x) => statusOf(x) === "live");
  const upcoming = m.filter((x) => statusOf(x) === "scheduled");
  const completed = m.filter((x) => statusOf(x) === "completed");

  const val = (n, st) => (st === "ok" ? n : "—");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold md:text-4xl">
            DASHBOARD <span className="text-cyan">CONTROL ROOM</span>
          </h1>
          <p className="mt-1 text-sm text-white/50">
            Welcome back, <span className="font-semibold text-white/80">{user?.email}</span> — everything across VCL at a glance.
          </p>
        </div>
        <span className="rounded-full border border-cyan/40 bg-cyan/10 px-3 py-1 text-xs font-bold tracking-widest text-cyan">
          PHASE 1 · BRANDING & SHELL
        </span>
      </div>

      {anyError && <DbWarning />}

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard delay={0} icon={CalendarDays} label="Total Matches" bn="সর্বমোট ম্যাচ" value={val(m.length, matches.status)} tone="bg-cyan/15 text-cyan" to="/admin/matches" />
        <StatCard delay={0.05} icon={Radio} label="Live Matches" bn="লাইভ ম্যাচ" value={val(live.length, matches.status)} tone="bg-red-500/15 text-red-400" to="/admin/matches" />
        <StatCard delay={0.1} icon={Clock} label="Upcoming" bn="আসন্য ম্যাচ" value={val(upcoming.length, matches.status)} tone="bg-flame/15 text-flame" to="/admin/matches" />
        <StatCard delay={0.15} icon={TrendingUp} label="Completed" bn="সমাপ্ত ম্যাচ" value={val(completed.length, matches.status)} tone="bg-emerald-500/15 text-emerald-400" to="/admin/matches" />
        <StatCard delay={0.2} icon={Trophy} label="Tournaments" bn="টুর্নামেন্ট" value={val(tournaments.docs.length, tournaments.status)} tone="bg-flame/15 text-flame" to="/admin/tournaments" />
        <StatCard delay={0.25} icon={Users} label="Teams" bn="দল" value={val(teams.docs.length, teams.status)} tone="bg-cyan/15 text-cyan" to="/admin/teams" />
        <StatCard delay={0.3} icon={UserRound} label="Players" bn="খেলোয়াড়" value={val(players.docs.length, players.status)} tone="bg-cyan/15 text-cyan" to="/admin/players" />
        <StatCard delay={0.35} icon={Activity} label="Active Scorers" bn="স্কোরার" value="—" tone="bg-purple-500/15 text-purple-400" to="/admin/users" />
      </div>

      {/* Quick actions */}
      <Panel title="Quick Actions" icon={Zap}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { to: "/admin/tournaments", icon: Trophy, label: "New Tournament", bn: "নতুন টুর্নামেন্ট", phase: 3 },
            { to: "/admin/teams", icon: Users, label: "New Team", bn: "নতুন দল", phase: 3 },
            { to: "/admin/matches", icon: Plus, label: "New Match", bn: "নতুন ম্যাচ", phase: 3 },
            { to: "/admin/scoring", icon: Activity, label: "Start Scoring", bn: "স্কোরিং শুরু", phase: 4 },
          ].map((a) => (
            <Link
              key={a.label}
              to={a.to}
              className="group flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-navy/50 px-3 py-4 text-center transition hover:border-cyan/50 hover:bg-cyan/5"
            >
              <a.icon className="text-cyan transition group-hover:scale-110" size={24} />
              <span className="text-sm font-bold">{a.label}</span>
              <span className="bn text-[11px] text-white/40">{a.bn}</span>
              <span className="text-[10px] font-semibold tracking-widest text-flame/70">PHASE {a.phase}</span>
            </Link>
          ))}
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Live preview */}
        <Panel title="Live Match Preview" icon={Radio} actionLabel="Matches" actionTo="/admin/matches">
          {live.length === 0 ? (
            <EmptyNote>
              No live match right now. Start scoring in Phase 4 and the live
              scoreboard preview will render here in realtime.
            </EmptyNote>
          ) : (
            <div className="space-y-3">
              {live.slice(0, 2).map((x) => (
                <div key={x.id} className="rounded-xl border border-cyan/40 bg-cyan/5 p-4">
                  <div className="text-xs font-bold tracking-wider text-white/60">
                    {x.title || `${x.teamA?.name ?? "Team A"} vs ${x.teamB?.name ?? "Team B"}`}
                  </div>
                  <div className="font-display text-3xl font-bold text-cyan">{scoreLine(x)}</div>
                  <div className="text-xs text-white/50">{x.liveScore?.overs ?? "0.0"} overs · {x.venue ?? ""}</div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {/* Upcoming fixtures */}
        <Panel title="Upcoming Fixtures" icon={Clock} actionLabel="Matches" actionTo="/admin/matches">
          {upcoming.length === 0 ? (
            <EmptyNote>No fixtures scheduled yet. Create matches in Phase 3.</EmptyNote>
          ) : (
            <ul className="space-y-2">
              {upcoming.slice(0, 5).map((x) => (
                <li key={x.id} className="flex items-center justify-between rounded-lg bg-navy/50 px-3 py-2 text-sm">
                  <span className="font-semibold">{x.title || `${x.teamA?.name} vs ${x.teamB?.name}`}</span>
                  <span className="text-xs text-white/50">{x.matchDate || x.date}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Recent results */}
        <Panel title="Recent Results" icon={TrendingUp} actionLabel="History" actionTo="/admin/history">
          {completed.length === 0 ? (
            <EmptyNote>Completed matches will be listed here once Phase 3–4 data flows in.</EmptyNote>
          ) : (
            <ul className="space-y-2">
              {completed.slice(0, 5).map((x) => (
                <li key={x.id} className="flex items-center justify-between rounded-lg bg-navy/50 px-3 py-2 text-sm">
                  <span className="font-semibold">{x.title || `${x.teamA?.name} vs ${x.teamB?.name}`}</span>
                  <span className="text-xs font-bold text-emerald-400">{x.result || "—"}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Recent activity */}
        <Panel title="Recent Activity" icon={LayoutDashboard} actionLabel="Users" actionTo="/admin/users">
          {activity.status === "error" || activity.docs.length === 0 ? (
            <EmptyNote>Activity logs (audit trail) arrive with Phase 2 security & role management.</EmptyNote>
          ) : (
            <ul className="space-y-2 text-sm">
              {activity.docs.map((a) => (
                <li key={a.id} className="rounded-lg bg-navy/50 px-3 py-2">
                  <span className="font-semibold text-cyan">{a.actorEmail || a.actor || "system"}</span>{" "}
                  <span className="text-white/70">{a.action}</span>
                  <span className="ml-2 text-xs text-white/40">{a.createdAt?.toDate?.().toLocaleString?.() ?? ""}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Tournament statistics footer strip */}
      <Panel title="Tournament Statistics" icon={Trophy} actionLabel="Tournaments" actionTo="/admin/tournaments">
        {tournaments.docs.length === 0 ? (
          <EmptyNote>
            Create your first tournament in Phase 3 — league, knockout or custom village
            format — and standings, NRR and top run-getters will chart here.
          </EmptyNote>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {tournaments.docs.slice(0, 3).map((t) => (
              <div key={t.id} className="rounded-xl border border-white/10 bg-navy/50 p-4">
                <div className="font-display text-lg font-bold">{t.name}</div>
                <div className="text-xs text-white/50">{t.format || "League"} · {t.status || "upcoming"}</div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
