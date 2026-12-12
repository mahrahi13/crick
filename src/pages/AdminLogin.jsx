import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Lock, Mail, AlertCircle, LogIn } from "lucide-react";
import { useAuth } from "../hooks/useAuth.js";
import { logActivity } from "../hooks/logActivity.js";
import VclLogo from "../components/brand/VclLogo.jsx";

function friendlyError(code) {
  switch (code) {
    case "auth/invalid-email":
      return "That email address doesn't look valid.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Incorrect email or password.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/network-request-failed":
      return "Network problem reaching Firebase Authentication.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not enabled for this Firebase project yet (see README).";
    default:
      return "Sign-in failed. Please try again.";
  }
}

export default function AdminLogin() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
      await logActivity("LOGIN", { detail: "admin login" });
      navigate("/admin", { replace: true });
    } catch (err) {
      setError({ code: err?.code, msg: friendlyError(err?.code) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(500px 260px at 20% 15%, rgba(0,217,255,0.14), transparent), radial-gradient(500px 260px at 80% 85%, rgba(255,138,36,0.12), transparent)",
        }}
      />
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        className="broadcast-card glow-cyan relative w-full max-w-md rounded-2xl p-8"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <VclLogo size={56} withText={false} />
          <h1 className="mt-4 font-display text-3xl font-bold tracking-wide">
            ADMIN <span className="text-cyan">LOGIN</span>
          </h1>
          <p className="mt-1 text-xs font-semibold tracking-[0.25em] text-white/45">
            YOUR GAME. YOUR BROADCAST.
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-bold tracking-wider text-white/60">EMAIL</span>
            <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-navy/70 px-3 focus-within:border-cyan">
              <Mail size={18} className="text-cyan/70" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@vcl.com"
                className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-white/25"
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-bold tracking-wider text-white/60">PASSWORD</span>
            <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-navy/70 px-3 focus-within:border-cyan">
              <Lock size={18} className="text-cyan/70" />
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-white/25"
              />
            </div>
          </label>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span>
                {error.msg}
                {error.code === "auth/operation-not-allowed" && (
                  <span className="block text-red-200/70">
                    Firebase Console → Authentication → Sign-in method → enable Email/Password.
                  </span>
                )}
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="glow-cyan flex w-full items-center justify-center gap-2 rounded-xl bg-cyan py-3 font-display text-lg font-bold text-navy transition hover:bg-white disabled:opacity-50"
          >
            {busy ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-navy/40 border-t-navy" /> : <LogIn size={18} />}
            {busy ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-white/40">
          <Link to="/" className="hover:text-cyan">← Back to public site</Link>
        </div>
      </motion.div>
    </div>
  );
}
