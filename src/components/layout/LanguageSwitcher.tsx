"use client";
import { LANGUAGES } from "@/lib/constants";
import { useApp } from "@/components/layout/AppProvider";

export function LanguageSwitcher({ size = "md" }: { size?: "sm" | "md" }) {
  const { language, setLanguage } = useApp();
  const sm = size === "sm";
  return (
    <div
      role="radiogroup"
      aria-label="Language"
      className={`inline-flex rounded-full bg-white p-1 ring-1 ring-line ${sm ? "" : "shadow-card"}`}
    >
      {LANGUAGES.map((l) => {
        const active = l.code === language;
        return (
          <button
            key={l.code}
            role="radio"
            aria-checked={active}
            lang={l.code.slice(0, 2)}
            onClick={() => setLanguage(l.code)}
            title={l.english}
            className={`rounded-full font-medium transition-colors ${
              sm ? "px-2.5 py-1 text-xs" : "min-h-11 px-4 py-2 text-sm"
            } ${active ? "bg-navy text-white" : "text-muted hover:text-navy"}`}
          >
            {sm ? l.short : l.native}
          </button>
        );
      })}
    </div>
  );
}
