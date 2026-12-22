/**
 * SOCIVI V2.0 — Chill 3-Tone Flat Logo Mark & Wordmark (no gradients).
 * Palette: #101C35 (Deep Navy) | #2DD4BF (Chill Teal) | #6366F1 (Soft Indigo)
 */
import React from "react";

export function SociviLogo({
  size = 34,
  showWordmark = true,
  inverted = false,
  className = "",
}: {
  size?: number;
  showWordmark?: boolean;
  inverted?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Rounded chill canvas */}
        <rect x="2" y="2" width="60" height="60" rx="16" fill="#101C35" />
        <rect
          x="6.5"
          y="6.5"
          width="51"
          height="51"
          rx="12"
          stroke="#2DD4BF"
          strokeOpacity="0.18"
          strokeWidth="1"
        />
        {/* Lower soft indigo ribbon */}
        <path
          d="M17.5 40.5C19.2 47.4 25.8 50.8 33.8 50.3C42.5 49.8 48.2 44.5 47.7 37C47.2 30.2 41.5 27.8 32.2 28.5"
          stroke="#6366F1"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Upper chill teal ribbon */}
        <path
          d="M46.5 23.5C44.8 16.6 38.2 13.2 30.2 13.7C21.5 14.2 15.8 19.5 16.3 27C16.8 33.8 22.5 36.2 31.8 35.5"
          stroke="#2DD4BF"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Crisp interlock core & calm spark */}
        <circle cx="32" cy="32" r="3.4" fill="#101C35" />
        <circle cx="32" cy="32" r="1.6" fill="#FFFFFF" />
        {/* Floating accent dots */}
        <circle cx="47.2" cy="18" r="2.1" fill="#2DD4BF" fillOpacity="0.88" />
        <circle cx="16.8" cy="46" r="2.1" fill="#6366F1" fillOpacity="0.88" />
      </svg>

      {showWordmark && (
        <span className="inline-flex flex-col leading-none">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`font-extrabold tracking-[0.06em] text-[15px] ${
                inverted ? "text-white" : "text-[#101C35]"
              }`}
            >
              SOCIVI
            </span>
            <span className="inline-flex items-center gap-0.5" aria-hidden="true">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2DD4BF]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#6366F1]" />
            </span>
          </span>
          <span
            className={`text-[10px] font-medium tracking-wide mt-0.5 ${
              inverted ? "text-slate-300" : "text-slate-500"
            }`}
          >
            AI Social Automation OS
          </span>
        </span>
      )}
    </span>
  );
}
