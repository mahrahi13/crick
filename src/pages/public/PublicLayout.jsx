import React from "react";
import { Link } from "react-router-dom";
import VclLogo from "../../components/brand/VclLogo.jsx";

/**
 * Shared chrome for public fan-facing pages (/live, /scorecard).
 * No auth required; all data is read via public Firestore rules.
 */
export default function PublicLayout({ children, title, subtitle }) {
  return (
    <div className="min-h-screen bg-navy">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-navy/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-3">
            <VclLogo size={36} withText={false} />
            <span className="font-display text-lg font-bold tracking-widest">
              VILLAGE <span className="text-cyan">CRICKET</span> LIVE
            </span>
          </Link>
          <nav className="flex items-center gap-2">
            <Link to="/live" className="rounded-lg px-3 py-2 text-sm font-semibold text-white/80 hover:text-cyan">
              Live Scores
            </Link>
            <Link to="/admin/login" className="rounded-lg bg-cyan px-4 py-2 text-sm font-bold text-navy transition hover:bg-white">
              Admin Login
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {title && (
          <div className="mb-6">
            <h1 className="font-display text-3xl font-bold md:text-4xl">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-white/50">{subtitle}</p>}
          </div>
        )}
        {children}
      </main>

      <footer className="mt-10 border-t border-white/10 px-4 py-6 text-center text-xs text-white/35">
        VCL — Village Cricket Live · তোমার খেলা, তোমার সম্প্রচার (Your match, your broadcast)
      </footer>
    </div>
  );
}
