import React, { useMemo, useState } from "react";
import {
  Radio, Copy, Check, AlertCircle, Sparkles, Flag, Coffee, PauseCircle, Trophy, Medal, Megaphone, Coins,
} from "lucide-react";
import { useCollection } from "../../hooks/useCollection.js";
import { useCrud } from "../../hooks/useCrud.js";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../config/firebase.js";
import { logActivity } from "../../hooks/logActivity.js";

const GRAPHICS = [
  { key: "match_intro", label: "Match Intro", icon: Megaphone, needs: { title: "Match name vs name" } },
  { key: "toss", label: "Toss Result", icon: Coins, needs: { title: "X won the toss — elected to bat/bowl" } },
  { key: "strategic_break", label: "Strategic Break", icon: Coffee },
  { key: "innings_break", label: "Innings Break", icon: PauseCircle, needs: { subtitle: "Innings summary" } },
  { key: "match_result", label: "Match Result", icon: Flag, needs: { title: "Result text" } },
  { key: "potm", label: "Player of the Match", icon: Medal, needs: { title: "Player name" } },
  { key: "custom", label: "Custom Graphic", icon: Sparkles, needs: { title: "Custom text" } },
];

const GRAPHIC_KIND_LABELS = {
  match_intro: "MATCH INTRO", toss: "TOSS RESULT", strategic_break: "STRATEGIC BREAK",
  innings_break: "INNINGS BREAK", match_result: "MATCH RESULT", potm: "PLAYER OF THE MATCH",
  custom: "VCL BROADCAST",
};

export default function BroadcastPage() {
  const { docs: matches, status } = useCollection("matches", { orderField: "createdAt", max: 50 });
  const [matchId, setMatchId] = useState(null);
  const [copied, setCopied] = useState("");
  const [msg, setMsg] = useState(null);
  const [customTitle, setCustomTitle] = useState("");
  const [customSub, setCustomSub] = useState("");

  const selected = matches.find((m) => m.id === matchId) || null;

  const overlayUrls = useMemo(() => {
    if (!matchId || typeof window === "undefined") return {};
    const base = `${window.location.origin}/overlay/${matchId}`;
    return { standard: base, compact: `${base}?layout=compact`, vertical: `${base}?layout=vertical` };
  }, [matchId]);

  const copy = async (label, url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(label);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setMsg({ ok: false, text: "Clipboard blocked — copy the URL manually below." });
    }
  };

  /** Trigger a manual graphic: bumps triggerSeq so every connected overlay
   *  (including reconnects) shows it exactly once. */
  const trigger = async (gk) => {
    if (!matchId) { setMsg({ ok: false, text: "Pick a match first." }); return; }
    const title = gk === "custom"
      ? customTitle
      : gk === "toss" && selected?.tossWinnerId
        ? `${selected.tossWinnerId} won the toss — elected to ${selected.tossDecision || "bat"}`
        : gk === "match_intro" && selected
          ? `${selected.title || `${selected.teamAId} vs ${selected.teamBId}`} · ${selected.venue || ""}`
          : selected?.title || GRAPHIC_KIND_LABELS[gk];
    const subtitle = gk === "custom" ? customSub : gk === "potm" ? "Player of the Match" : null;

    try {
      const ref = doc(db, "matches", matchId, "broadcast_settings", "current");
      await setDoc(ref, {
        activeGraphic: { kind: gk, kindLabel: GRAPHIC_KIND_LABELS[gk], title, subtitle },
        triggerSeq: Math.floor(Date.now() / 1000), // monotonic
        triggeredAt: serverTimestamp(),
      }, { merge: true });
      await logActivity("BROADCAST_GRAPHIC", { target: gk, matchId });
      setMsg({ ok: true, text: `${GRAPHIC_KIND_LABELS[gk]} triggered — visible on all connected overlays.` });
    } catch (err) {
      setMsg({
        ok: false,
        text: err?.code === "permission-denied"
          ? "Permission denied — broadcast writes need firestore.rules deployed + ADMIN role."
          : `Trigger failed: ${err?.message || "unknown error"}`,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold md:text-4xl">
          BROADCAST <span className="text-cyan">CONTROL</span>
        </h1>
        <p className="mt-1 text-sm text-white/50">
          OBS browser-source overlays, driven live by Firestore. <span className="bn">ওবিএস ওভারলে নিয়ন্ত্রণ প্যানেল।</span>
        </p>
      </div>

      {status === "error" && (
        <div className="flex items-start gap-3 rounded-xl border border-flame/40 bg-flame/10 px-4 py-3 text-sm text-flame/90">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>Cannot read matches — expected until firestore.rules are deployed.</span>
        </div>
      )}

      {msg && (
        <div className={`rounded-xl border px-4 py-3 text-sm ${msg.ok ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-red-400/40 bg-red-500/10 text-red-200"}`}>
          {msg.text}
        </div>
      )}

      {/* Match picker */}
      <section className="broadcast-card rounded-2xl p-5">
        <h3 className="mb-3 font-display text-xl font-bold">1 · Choose Match</h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((m) => (
            <button key={m.id} onClick={() => setMatchId(m.id)}
              className={`rounded-xl border px-4 py-3 text-left text-sm transition ${matchId === m.id ? "border-cyan bg-cyan/10" : "border-white/10 hover:border-cyan/50"}`}>
              <div className="font-bold">{m.title || `${m.teamAId} vs ${m.teamBId}`}</div>
              <div className="text-xs text-white/45">{m.matchDate || "—"} · {m.status || "scheduled"}</div>
            </button>
          ))}
          {status === "ok" && matches.length === 0 && (
            <div className="text-sm text-white/45 sm:col-span-2 lg:col-span-3">No matches — create them in Match Management.</div>
          )}
        </div>
      </section>

      {/* Overlay URLs */}
      {matchId && (
        <section className="broadcast-card rounded-2xl p-5">
          <h3 className="mb-1 font-display text-xl font-bold">2 · Add Browser Source in OBS</h3>
          <p className="mb-4 text-xs text-white/50">
            In OBS: Sources → + → Browser. Set size exactly as shown. Keep “Shutdown source when not visible” OFF for realtime.
          </p>
          <div className="space-y-2">
            {[
              { label: "Standard 16:9", url: overlayUrls.standard, size: "1920 × 1080" },
              { label: "Compact Lower Third", url: overlayUrls.compact, size: "1920 × 220" },
              { label: "Vertical 9:16", url: overlayUrls.vertical, size: "1080 × 1920" },
            ].map((o) => (
              <div key={o.label} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-navy/60 px-4 py-3">
                <Radio size={16} className="shrink-0 text-cyan" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold">{o.label} <span className="ml-1 text-xs font-normal text-flame">{o.size}</span></div>
                  <div className="truncate font-mono text-[11px] text-cyan/80">{o.url}</div>
                </div>
                <button onClick={() => copy(o.label, o.url)}
                  className="flex items-center gap-1.5 rounded-lg bg-cyan px-3 py-1.5 text-xs font-bold text-navy hover:bg-white">
                  {copied === o.label ? <><Check size={13} /> COPIED</> : <><Copy size={13} /> COPY</>}
                </button>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-white/40">
            Transparent background, no refresh ever needed (Firestore realtime). Animations never repeat after reconnect.
          </p>
        </section>
      )}

      {/* Manual graphics */}
      {matchId && (
        <section className="broadcast-card rounded-2xl p-5">
          <h3 className="mb-3 font-display text-xl font-bold">3 · Trigger Broadcast Graphics</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {GRAPHICS.map((g) => (
              <button key={g.key} onClick={() => trigger(g.key)}
                className="flex flex-col items-center gap-1.5 rounded-xl border border-white/10 bg-navy/60 px-3 py-4 text-center transition hover:border-flame/60 hover:bg-flame/5">
                <g.icon size={22} className="text-flame" />
                <span className="text-xs font-bold text-white/85">{g.label}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} placeholder="Custom graphic main text"
              className="rounded-xl border border-white/15 bg-navy/70 px-3 py-2.5 text-sm outline-none focus:border-cyan" />
            <input value={customSub} onChange={(e) => setCustomSub(e.target.value)} placeholder="Custom subtitle (optional)"
              className="rounded-xl border border-white/15 bg-navy/70 px-3 py-2.5 text-sm outline-none focus:border-cyan" />
          </div>
          <p className="mt-3 text-[11px] text-white/40">
            FOUR / SIX / WICKET flash animations fire automatically from the scoring engine — no manual action needed.
            Graphics show for ~6 seconds on every connected overlay, exactly once (triggerSeq guard).
          </p>
        </section>
      )}
    </div>
  );
}
