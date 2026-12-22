/**
 * SOCIVI V2.0 — Flat Geometric Brand Mark & Wordmark (no gradients).
 */
import React from "react";

export function SociviLogo({
  size = 32,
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
        <rect x="2" y="2" width="60" height="60" rx="14" fill="#101C35" />
        <path
          d="M42.5 20.5C42.5 17 38.2 15 32 15C24.8 15 20.5 18.5 20.5 23.4C20.5 28.6 25.8 30.6 32.5 32.1C39.2 33.6 44 36 44 41.5C44 47.2 38.8 50.5 31 50.5C24.2 50.5 20 48 19 44.2"
          stroke="#FFFFFF"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="44" cy="18.2" r="3.2" fill="#2DD4BF" />
        <circle cx="19.5" cy="44.5" r="2.8" fill="#6366F1" />
      </svg>
      {showWordmark && (
        <span className="inline-flex flex-col leading-none">
          <span
            className={`font-extrabold tracking-tight text-base ${
              inverted ? "text-white" : "text-[#101C35]"
            }`}
          >
            SOCIVI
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
