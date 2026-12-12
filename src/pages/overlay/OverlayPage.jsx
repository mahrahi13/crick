import React, { useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useOverlayData } from "../../hooks/useOverlayData.js";
import { formatOvers, currentRunRate, requiredRunRate } from "../../engine/scoringEngine.js";

/**
 * OBS BROWSER SOURCE OVERLAY — add to OBS as a Browser Source:
 *   URL:   <site>/overlay/<matchId>
 *   Size:  1920 x 1080 (use ?layout=vertical for 9:16, ?layout=compact for a
 *          slim lower third at 1920x220)
 *   Custom CSS in OBS should keep body background transparent; this page
 *   itself renders with a fully transparent background.
 */

const FLASH_BG = {
  FOUR: "from-flame to-orange-600",
  SIX: "from-cyan to-blue-500",
  WICKET: "from-red-600 to-red-800",
  FIFTY: "from-cyan to-emerald-500",
  HUNDRED: "from-flame to-rose-500",
};

const FLASH_LABEL = {
  FOUR: "FOUR!", SIX: "SIX!", WICKET: "WICKET!",
  FIFTY: "FIFTY!", HUNDRED: "HUNDRED!",
};

function BallsStrip({ deliveries }) {
  const last6 = [...deliveries]
    .sort((a, b) => (a.clientSeq ?? 0) - (b.clientSeq ?? 0))
    .filter((d) => d.type === "DELIVERY")
    .slice(-6);
  return (
    <div className="flex items-center gap-2">
      {last6.map((d) => {
        const label = d.wicket ? "W"
          : d.extra === "wide" ? `${1 + (d.extraRuns ?? 0)}wd`
          : d.extra === "noball" ? `${(d.runs ?? 0) + 1 + (d.extraRuns ?? 0)}nb`
          : d.extra === "bye" ? `${d.runs}b`
          : d.extra === "legbye" ? `${d.runs}lb`
          : String(d.runs ?? 0);
        const tone = d.wicket ? "bg-red-500"
          : d.extra ? "bg-yellow-400 text-navy"
          : (d.runs === 4 || d.runs === 6) ? "bg-flame text-navy"
          : "bg-white/25";
        return (
          <span key={d.eventId} className={`flex h-11 w-11 items-center justify-center rounded-full text-lg font-extrabold text-white ${tone}`}>
            {label}
          </span>
        );
      })}
    </div>
  );
}

export default function OverlayPage() {
  const { matchId } = useParams();
  const [params] = useSearchParams();
  const layout = params.get("layout") || "standard"; // standard | compact | vertical
  const { match, state, deliveries, flash, clearFlash, graphic, clearGraphic, roster, teamNames } = useOverlayData(matchId);

  /* OBS mode: kill the page background while this route is mounted. */
  useEffect(() => {
    document.documentElement.classList.add("overlay-mode");
    return () => document.documentElement.classList.remove("overlay-mode");
  }, []);

  useEffect(() => {
    if (flash) {
      const t = setTimeout(clearFlash, 5000);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [flash, clearFlash]);

  useEffect(() => {
    if (graphic) {
      const t = setTimeout(clearGraphic, 6000);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [graphic, clearGraphic]);

  const inn = state?.innings?.[state.currentInnings] ?? null;
  const striker = inn?.batters?.[inn.strikerId];
  const nonStriker = inn?.batters?.[inn.nonStrikerId];
  const bowlerStats = inn?.bowlerId ? inn.bowlers[inn.bowlerId] : null;
  const pName = (id) => (id ? roster[id]?.name || id : "—");
  const teamName = (id) => teamNames[id] || state?.config?.teams?.find((t) => t.id === id)?.name || (id ?? "");

  if (!match || !inn) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-transparent">
        <div className="rounded-lg bg-navy/80 px-6 py-2 font-display text-sm tracking-widest text-cyan">
          VCL OVERLAY — waiting for match data…
        </div>
      </div>
    );
  }

  const isVertical = layout === "vertical";
  const isCompact = layout === "compact";
  const scale = isVertical ? "text-[40px]" : "text-[52px]";

  return (
    <div
      className={`relative flex flex-col bg-transparent ${
        isCompact
          ? "h-[220px] justify-end px-6"
          : isVertical
          ? "h-screen items-center justify-end pb-[12vh] px-4"
          : "h-screen justify-end pb-[76px] px-[72px]"
      }`}
      style={{ fontFamily: "'Barlow Condensed', sans-serif", color: "#fff" }}
    >
      {/* ---------- lower third scoreboard ---------- */}
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className={`flex items-stretch overflow-hidden rounded-lg shadow-2xl ${isVertical ? "w-[92%]" : isCompact ? "w-[1500px]" : "w-[1500px]"}`}
        style={{ background: "linear-gradient(90deg, #071426ee 0%, #10233Dee 70%, #071426ee 100%)", border: "2px solid rgba(0,217,255,0.35)" }}
      >
        {/* LIVE flag */}
        <div className="flex flex-col items-center justify-center bg-flame px-5 py-3 font-extrabold tracking-widest text-navy">
          <span className="text-lg leading-none">LIVE</span>
          <span className="mt-0.5 text-[10px] tracking-[0.2em]">VCL</span>
        </div>

        {/* batting team + score */}
        <div className="flex items-center gap-4 px-6 py-3">
          <div>
            <div className="text-[15px] font-bold uppercase tracking-[0.2em] text-cyan/80">
              {teamName(inn.battingTeamId)}
            </div>
            <div className={`font-display font-bold leading-none ${scale}`}>
              {inn.runs}/{inn.wickets}
              <span className="ml-3 text-2xl text-white/70">({formatOvers(inn.legalBalls)})</span>
            </div>
          </div>
        </div>

        {/* striker + bowler */}
        {!isCompact && (
          <div className="flex items-center gap-6 border-l border-white/10 px-6 py-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/45">Batting</div>
              <div className="text-xl font-bold leading-tight">{pName(inn.strikerId)} <span className="text-cyan">{striker ? `${striker.runs} (${striker.balls})` : ""}</span></div>
              <div className="text-[13px] text-white/50">{pName(inn.nonStrikerId)} <span className="text-white/30">(non-striker)</span></div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/45">Bowling</div>
              <div className="text-xl font-bold leading-tight">{pName(inn.bowlerId)}</div>
              <div className="text-[13px] text-flame">{bowlerStats ? `${formatOvers(bowlerStats.balls)} ov · ${bowlerStats.runs} runs · ${bowlerStats.wickets} w` : ""}</div>
            </div>
          </div>
        )}

        {/* rates + last six */}
        <div className="flex flex-1 items-center justify-end gap-8 border-l border-white/10 px-6 py-3">
          <div className="text-right">
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/45">CRR</div>
            <div className="text-2xl font-bold text-cyan">{currentRunRate(inn).toFixed(2)}</div>
          </div>
          {state.target && (
            <div className="text-right">
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/45">RRR</div>
              <div className="text-2xl font-bold text-flame">{requiredRunRate(state)?.toFixed(2) ?? "—"}</div>
              <div className="text-[11px] text-white/50">Target {state.target}</div>
            </div>
          )}
          {!isCompact && <BallsStrip deliveries={deliveries} />}
        </div>
      </motion.div>

      {/* ---------- flash animations (FOUR / SIX / WICKET) ---------- */}
      <AnimatePresence>
        {flash && (
          <motion.div
            key={flash.id}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.4 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2"
          >
            <div className={`rounded-2xl bg-gradient-to-br ${FLASH_BG[flash.kind]} px-16 py-6 font-display text-[110px] font-bold leading-none text-white shadow-[0_0_80px_rgba(255,138,36,0.45)]`}
              style={{ WebkitTextStroke: "2px rgba(255,255,255,0.25)" }}>
              {FLASH_LABEL[flash.kind] || `${flash.kind}!`}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- manual graphics from the control panel ---------- */}
      <AnimatePresence>
        {graphic && (
          <motion.div
            key={graphic.seq}
            initial={{ opacity: 0, y: -60 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -60 }}
            className="pointer-events-none absolute left-1/2 top-[20%] -translate-x-1/2"
          >
            <div className="max-w-[1400px] rounded-xl border-2 border-cyan/50 bg-navy/95 px-10 py-6 text-center shadow-2xl">
              <div className="text-[13px] font-bold uppercase tracking-[0.35em] text-cyan">{graphic.kindLabel || "VCL BROADCAST"}</div>
              <div className="mt-1 font-display text-4xl font-bold leading-tight text-white">{graphic.title}</div>
              {graphic.subtitle && <div className="mt-1 text-xl text-white/70">{graphic.subtitle}</div>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
