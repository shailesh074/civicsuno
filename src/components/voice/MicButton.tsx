"use client";
import { Loader2, Mic, Square, Volume2 } from "lucide-react";

export type MicVisual = "idle" | "listening" | "processing" | "speaking" | "disabled";

export function MicButton({
  state,
  onClick,
  label,
  size = "lg",
}: {
  state: MicVisual;
  onClick: () => void;
  label: string;
  size?: "lg" | "md";
}) {
  const lg = size === "lg";
  const dim = lg ? "h-32 w-32 sm:h-36 sm:w-36" : "h-20 w-20";
  const icon = lg ? "h-12 w-12" : "h-8 w-8";
  const Icon = state === "listening" ? Square : state === "processing" ? Loader2 : state === "speaking" ? Volume2 : Mic;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={state === "disabled" || state === "processing"}
      aria-label={label}
      aria-pressed={state === "listening"}
      className={`group relative grid ${dim} shrink-0 place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-brand/30 disabled:cursor-not-allowed`}
    >
      {(state === "idle" || state === "listening") && (
        <>
          <span
            className={`absolute inset-0 rounded-full ${state === "listening" ? "bg-brand/30" : "bg-brand/15"} animate-ring`}
          />
          <span
            className={`absolute inset-0 rounded-full ${state === "listening" ? "bg-brand/25" : "bg-brand/10"} animate-ring [animation-delay:1.2s]`}
          />
        </>
      )}
      <span
        className={`relative grid h-full w-full place-items-center rounded-full text-white shadow-mic transition-all duration-300 group-active:scale-95 ${
          state === "listening"
            ? "scale-105 bg-gradient-to-b from-[#ff5a6a] to-[#e11d48]"
            : state === "disabled"
              ? "bg-slate-300 shadow-none"
              : "bg-gradient-to-b from-[#4f6bff] to-brand-700 group-hover:scale-[1.03]"
        }`}
      >
        <Icon className={`${icon} ${state === "processing" ? "animate-spin" : ""} ${state === "listening" ? "h-9 w-9 fill-current" : ""}`} />
      </span>
    </button>
  );
}
