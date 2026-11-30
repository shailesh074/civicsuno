"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, FlaskConical, ListChecks, Mic } from "lucide-react";
import { SimulatedBadge } from "@/components/complaints/ComplaintCard";
import { officialText } from "@/lib/complaint-engine";
import { OFFICIAL_APP_URL } from "@/lib/constants";
import { t } from "@/lib/i18n";
import type { Language, SavedComplaint } from "@/types/complaint";

export function ComplaintSaved({ complaint: c, lang, onAnother }: { complaint: SavedComplaint; lang: Language; onAnother: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = officialText(c, c.reference);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="animate-fade-up">
      <div className="flex flex-col items-center text-center">
        <span className="grid h-20 w-20 animate-pop place-items-center rounded-full bg-success text-white shadow-[0_18px_40px_-12px_rgb(22_163_74/0.55)]">
          <Check className="h-10 w-10" strokeWidth={3} />
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-navy sm:text-3xl">{t(lang, "demoCreatedTitle")}</h1>
        <p className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800 ring-1 ring-amber-200">
          <FlaskConical className="h-4 w-4" />
          {t(lang, "simulatedNote")}
        </p>
      </div>

      <div className="mt-6 rounded-3xl bg-white p-5 text-center shadow-card ring-1 ring-line/60">
        <div className="text-xs font-medium uppercase tracking-wide text-muted">{t(lang, "demoRef")}</div>
        <div className="mt-1 font-mono text-3xl font-bold tracking-wider text-navy">{c.reference}</div>
        <p className="mx-auto mt-2 max-w-sm text-xs text-muted">{t(lang, "demoRefNote")}</p>
        <div className="mt-3 flex justify-center">
          <SimulatedBadge lang={lang} />
        </div>
      </div>

      <div className="mt-4 rounded-3xl bg-white p-5 shadow-card ring-1 ring-line/60">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">Complaint</span>
          <button onClick={copy} className="flex items-center gap-1.5 text-sm font-medium text-brand">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? t(lang, "copied") : t(lang, "copyText")}
          </button>
        </div>
        <pre className="whitespace-pre-wrap break-words rounded-2xl bg-canvas p-4 font-sans text-sm leading-relaxed text-navy ring-1 ring-line/70">
          {text}
        </pre>
        <p className="mt-2 text-[11px] text-muted">
          {c.storedIn === "supabase" ? "Stored in CivicSuno's demo database." : "Stored on this device (demo)."}
        </p>
      </div>

      <div className="mt-5 grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={onAnother}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold text-navy shadow-card ring-1 ring-line/60 hover:bg-mist"
          >
            <Mic className="h-4 w-4" /> {t(lang, "reportAnother")}
          </button>
          <Link
            href="/complaints"
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-semibold text-white shadow-float hover:bg-brand-600"
          >
            <ListChecks className="h-4 w-4" /> {t(lang, "navMine")}
          </Link>
        </div>
        <a
          href={OFFICIAL_APP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center justify-center gap-2 rounded-2xl text-sm font-medium text-muted ring-1 ring-line hover:bg-white hover:text-navy"
        >
          {t(lang, "openSahaaya")} <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}
