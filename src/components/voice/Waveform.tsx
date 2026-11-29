"use client";

const BARS = [0.35, 0.6, 0.85, 0.5, 1, 0.7, 0.45, 0.9, 0.55, 0.8, 0.4, 0.65, 0.95, 0.5, 0.3];

/** Animated voice bars. `active` animates them; `loud` raises their amplitude while speech is detected. */
export function Waveform({ active, loud, tone = "brand" }: { active: boolean; loud?: boolean; tone?: "brand" | "rose" }) {
  const color = tone === "rose" ? "bg-rose-500" : "bg-brand";
  return (
    <div className="flex h-12 items-center justify-center gap-[5px]" aria-hidden="true">
      {BARS.map((h, i) => (
        <span
          key={i}
          className={`w-[5px] rounded-full ${color} transition-all duration-300 ${active ? "wave-bar" : ""}`}
          style={{
            height: `${Math.round((active ? (loud ? h : h * 0.45) : 0.12) * 48)}px`,
            animationDelay: `${(i % 5) * 0.12 + i * 0.03}s`,
            opacity: active ? 0.55 + h * 0.45 : 0.25,
          }}
        />
      ))}
    </div>
  );
}
