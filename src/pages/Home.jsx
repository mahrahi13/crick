import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Radio, Activity, Trophy, Users, BarChart3, ShieldCheck, ArrowRight, Play,
} from "lucide-react";
import VclLogo from "../components/brand/VclLogo.jsx";

const FEATURES = [
  {
    icon: Activity,
    title: "Ball-by-Ball Scoring Engine",
    bn: "বল বাই বল স্কোরিং",
    desc: "Professional scoring engine with wides, no-balls, byes, strike rotation and full match rules — built for tape tennis, hard tennis and leather ball cricket.",
  },
  {
    icon: Radio,
    title: "OBS Broadcast Overlays",
    bn: "ওবিএস ব্রডকাস্ট ওভারলে",
    desc: "Transparent 1920x1080 overlays with FOUR / SIX / WICKET animations, lower thirds and vertical 9:16 graphics, driven by realtime Firestore.",
  },
  {
    icon: BarChart3,
    title: "Live Scorecards & Stats",
    bn: "লাইভ স্কোরকার্ড ও পরিসংখ্যান",
    desc: "Full batting and bowling scorecards, partnerships, fall of wickets, run rates, points tables and tournament leaderboards for every fan.",
  },
  {
    icon: ShieldCheck,
    title: "Role-Based Control",
    bn: "রোল-ভিত্তিক নিয়ন্ত্রণ",
    desc: "Admin, scorer and viewer roles backed by Firebase Authentication and Firestore security rules — public visitors can never touch a score.",
  },
];

const STEPS = [
  { n: "01", t: "Create your tournament", d: "League, knockout or custom village formats with your own logo and banner." },
  { n: "02", t: "Add teams & players", d: "Squads, captains, jersey numbers, batting and bowling styles, photos." },
  { n: "03", t: "Score live from mobile", d: "Large touch-friendly scoring panel that even works offline and syncs later." },
  { n: "04", t: "Broadcast to the world", d: "Drop the overlay URL into OBS and stream a professional match graphics package." },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-navy">
      {/* Nav */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-navy/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/"><VclLogo size={40} withText={false} /></Link>
          <div className="hidden sm:block font-display text-lg font-bold tracking-widest">
            VILLAGE <span className="text-cyan">CRICKET</span> LIVE
          </div>
          <nav className="flex items-center gap-3">
            <Link to="/live" className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-white/80 hover:text-cyan md:block">
              Live Scores
            </Link>
            <Link
              to="/admin/login"
              className="rounded-lg bg-cyan px-4 py-2 text-sm font-bold text-navy transition hover:glow-cyan"
            >
              Admin Login
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "radial-gradient(600px 300px at 15% 20%, rgba(0,217,255,0.18), transparent), radial-gradient(500px 260px at 85% 70%, rgba(255,138,36,0.16), transparent)",
          }}
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan/40 bg-cyan/10 px-3 py-1 text-xs font-bold tracking-widest text-cyan">
              <span className="h-2 w-2 animate-pulse rounded-full bg-flame" /> BANGLADESH VILLAGE CRICKET PLATFORM
            </div>
            <h1 className="font-display text-5xl font-bold leading-[0.95] md:text-7xl">
              YOUR GAME.
              <br />
              <span className="text-cyan text-stroke-cyan">YOUR BROADCAST.</span>
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-white/70 md:text-lg">
              Score every match ball-by-ball from your phone and turn any village
              ground into a professional live broadcast with studio-grade OBS overlays.
            </p>
            <p className="bn mt-2 max-w-md text-sm text-white/55">
              মোবাইল থেকে বল বাই বল স্কোরিং করুন, আর গ্রামের মাঠকে বানিয়ে ফেলুন
              প্রফেশনাল লাইভ ব্রডকাস্ট।
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to="/admin/login"
                className="glow-cyan inline-flex items-center gap-2 rounded-xl bg-cyan px-6 py-3 font-display text-lg font-bold text-navy transition hover:bg-white"
              >
                Start Scoring <ArrowRight size={20} />
              </Link>
              <Link
                to="/live"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-6 py-3 font-display text-lg font-bold text-white transition hover:border-flame hover:text-flame"
              >
                <Play size={18} /> Watch Live
              </Link>
            </div>
          </motion.div>

          {/* Scoreboard mock */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="broadcast-card glow-cyan rounded-2xl p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="rounded-md bg-flame px-2 py-1 text-[11px] font-extrabold tracking-widest text-navy">
                LIVE
              </span>
              <span className="text-xs font-semibold tracking-widest text-white/50">T20 · TAPES BALL</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { team: "SHYAMOL SANGHA", short: "SHY", score: "142/4", overs: "16.2", hot: true },
                { team: "RUPGANJ WARRIORS", short: "RUP", score: "—", overs: "Yet to bat", hot: false },
              ].map((t) => (
                <div
                  key={t.short}
                  className={`rounded-xl border p-4 ${t.hot ? "border-cyan/50 bg-cyan/5" : "border-white/10"}`}
                >
                  <div className="text-xs font-bold tracking-wider text-white/60">{t.team}</div>
                  <div className="font-display text-4xl font-bold">{t.score}</div>
                  <div className="text-xs text-cyan">{t.overs}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between rounded-lg bg-navy-2/60 px-3 py-2">
                <span className="text-white/70">CRR</span>
                <span className="font-bold text-cyan">8.61</span>
                <span className="text-white/70">Batter A</span>
                <span className="font-bold">47 (29)</span>
              </div>
              <div className="flex items-center justify-center gap-2" aria-label="Last six balls">
                {["1", "4", "0", "W", "2", "6"].map((b, i) => (
                  <span
                    key={i}
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-extrabold ${
                      b === "W"
                        ? "bg-red-500 text-white"
                        : b === "4" || b === "6"
                        ? "bg-flame text-navy"
                        : "bg-white/10 text-white"
                    }`}
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-3 text-center text-[11px] font-semibold tracking-[0.25em] text-white/40">
              OVERLAY PREVIEW — RENDERED BY VCL BROADCAST ENGINE
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-white/10 bg-navy-2/40 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="font-display text-4xl font-bold">
            ONE PLATFORM. <span className="text-flame">EVERY GROUND.</span>
          </h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="broadcast-card rounded-2xl p-5 transition hover:border-cyan/40"
              >
                <f.icon className="mb-3 text-cyan" size={30} />
                <div className="font-display text-xl font-bold">{f.title}</div>
                <div className="bn mt-1 text-xs font-semibold text-flame/80">{f.bn}</div>
                <p className="mt-2 text-sm leading-relaxed text-white/65">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="font-display text-4xl font-bold">
            FROM THE <span className="text-cyan">TOSS</span> TO THE TROPHY
          </h2>
          <div className="mt-8 grid gap-5 md:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.n} className="relative rounded-2xl border border-white/10 p-5">
                <div className="font-display text-5xl font-bold text-white/10">{s.n}</div>
                <div className="mt-1 font-display text-xl font-bold">{s.t}</div>
                <p className="mt-2 text-sm text-white/60">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-navy-2/60 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 text-center">
          <VclLogo size={44} withText tagline />
          <p className="bn max-w-xl text-sm text-white/50">
            ভিলেজ ক্রিকেট লাইভ — বাংলাদেশের গ্রামীণ ক্রিকেটের জন্য প্রফেশনাল
            স্কোরিং ও ব্রডকাস্টিং প্ল্যাটফর্ম।
          </p>
          <div className="flex gap-5 text-sm font-semibold text-white/60">
            <Link to="/live" className="hover:text-cyan">Live Scores</Link>
            <Link to="/admin/login" className="hover:text-cyan">Admin</Link>
            <span className="text-white/25">© {new Date().getFullYear()} VCL</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
