import React from "react";

/**
 * Original VCL brand mark: a broadcast-styled cricket ball inside a
 * dual-sweep signal ring, with the signature cyan/flame gradient frame.
 */
export default function VclLogo({ size = 44, withText = true, tagline = false }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-label="VCL logo" role="img">
        <defs>
          <linearGradient id="vclBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#10233D" />
            <stop offset="1" stopColor="#071426" />
          </linearGradient>
          <linearGradient id="vclRing" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#FF8A24" />
            <stop offset="1" stopColor="#00D9FF" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#vclBg)" stroke="url(#vclRing)" strokeWidth="3" />
        <circle cx="32" cy="32" r="15" fill="none" stroke="#00D9FF" strokeWidth="2.5" />
        <path d="M32 32 L38 20 A14 14 0 0 1 32 47 Z" fill="#FF8A24" />
        <path d="M32 32 L26 44 A14 14 0 0 1 18 26 Z" fill="#00D9FF" opacity="0.85" />
        <circle cx="32" cy="32" r="2.6" fill="#FFFFFF" />
        <path d="M25 50 h14" stroke="#FF8A24" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      {withText && (
        <div className="leading-none">
          <div className="font-display text-2xl font-bold tracking-wide">
            VILLAGE <span className="text-cyan">CRICKET</span> LIVE
          </div>
          {tagline && (
            <div className="mt-1 text-[10px] font-semibold tracking-[0.28em] text-flame">
              YOUR GAME. YOUR BROADCAST.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
