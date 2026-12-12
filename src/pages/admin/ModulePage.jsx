import React from "react";
import { Link, useParams, Navigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Construction, ArrowLeft, Radio } from "lucide-react";

const PHASE_PLAN = {
  tournaments: { phase: 3, blurb: "Create, edit and delete tournaments with logos, banners, league / knockout / custom formats, fixtures and points tables." },
  teams: { phase: 3, blurb: "Team profiles with logo upload to Firebase Storage, captain, manager, squad and team info." },
  players: { phase: 3, blurb: "Player profiles with photo, jersey number, batting & bowling style, role, team assignment and career stats." },
  matches: { phase: 3, blurb: "Full match configuration: teams, venue, date, overs, ball type (tape / hard tennis / leather), toss, batting first and Playing XI." },
  scoring: { phase: 4, blurb: "The ball-by-ball scoring engine with runs, extras, all dismissal types, undo, striker/bowler switching and full cricket rules." },
  broadcast: { phase: 6, blurb: "OBS overlay control: match intro, toss, FOUR/SIX/WICKET animations, over and innings breaks, result and player of the match." },
  users: { phase: 2, blurb: "ADMIN / SCORER / VIEWER role management with audit logs, backed by Firestore security rules." },
  points: { phase: 8, blurb: "Tournament points tables with standings, net run rate and team comparisons." },
  stats: { phase: 8, blurb: "Batting, bowling and match statistics with career profiles and leaderboards." },
  history: { phase: 7, blurb: "Browse completed matches with full scorecards and results." },
  settings: { phase: 9, blurb: "Platform settings, local cricket rule configuration and deployment options." },
  live: { phase: 7, blurb: "Public live scores, full scorecards and match pages — no login needed." },
};

export default function ModulePage({ modules = [], publicPage = false }) {
  const { moduleKey } = useParams();
  const info = PHASE_PLAN[moduleKey] || (moduleKey ? { phase: "?", blurb: "Unknown module." } : null);

  if (moduleKey && !info) return <Navigate to="/admin" replace />;

  const title = publicPage
    ? "Public Live Score"
    : modules.find((m) => m.key === moduleKey)?.label || "Module";

  return (
    <div className="mx-auto max-w-2xl">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="broadcast-card rounded-2xl p-8 text-center"
      >
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-flame/15 text-flame">
          {publicPage ? <Radio size={30} /> : <Construction size={30} />}
        </div>
        <h1 className="font-display text-3xl font-bold">{title}</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/60">
          {info ? info.blurb : "This screen ships in a later phase of the VCL roadmap."}
        </p>
        {info && (
          <span className="mt-4 inline-block rounded-full border border-cyan/40 bg-cyan/10 px-4 py-1 text-xs font-bold tracking-widest text-cyan">
            SCHEDULED IN PHASE {info.phase}
          </span>
        )}
        <div className="mt-6">
          <Link
            to={publicPage ? "/" : "/admin"}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-2.5 text-sm font-bold text-white/80 transition hover:border-cyan hover:text-cyan"
          >
            <ArrowLeft size={16} /> Back to {publicPage ? "Home" : "Dashboard"}
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
