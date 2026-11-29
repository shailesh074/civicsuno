"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Info, ListChecks, Mic } from "lucide-react";
import { officialText } from "@/lib/complaint-engine";
import { OFFICIAL_GRIEVANCE_NAME, OFFICIAL_GRIEVANCE_URL } from "@/lib/constants";
import { t } from "@/lib/i18n";
import type { Language, SavedComplaint } from "@/types/complaint";

export function ComplaintSaved({ complaint, lang, onAnother }: { complaint: SavedComplaint; lang: Language; onAnother: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = officialText(complaint, complaint.demoReferenceId);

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
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-navy sm:text-3xl">{t(lang, "savedTitle")}</h1>
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          {t(lang, "statusLocal")}
        </span>
      </div>

      <div className="mt-6 rounded-3xl bg-white p-5 text-center shadow-card ring-1 ring-line/60">
        <div className="text-xs font-medium uppercase tracking-wide text-muted">{t(lang, "demoRef")}</div>
        <div className="mt-1 font-mono text-3xl font-bold tracking-wider text-navy">{complaint.demoReferenceId}</div>
        <p className="mx-auto mt-2 max-w-sm text-xs text-muted">{t(lang, "demoRefNote")}</p>
      </div>

      <div className="mt-4 rounded-3xl bg-white p-5 shadow-card ring-1 ring-line/60">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">Complaint text</span>
          <button onClick={copy} className="flex items-center gap-1.5 text-sm font-medium text-brand">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? t(lang, "copied") : t(lang, "copyText")}
          </button>
        </div>
        <pre className="whitespace-pre-wrap break-words rounded-2xl bg-canvas p-4 font-sans text-sm leading-relaxed text-navy ring-1 ring-line/70">
          {text}
        </pre>
      </div>

      <div className="mt-4 rounded-3xl bg-mist/70 p-5 ring-1 ring-brand/10">
        <div className="flex items-center gap-2 font-semibold text-navy">
          <Info className="h-4 w-4 text-brand" /> Finish on the official platform
        </div>
        <ol className="mt-3 grid gap-2 text-sm text-slate-600">
          <li>1. Copy the complaint text above.</li>
          <li>
            2. Open {OFFICIAL_GRIEVANCE_NAME} and register the grievance there (it may ask you to sign in with your
            mobile number — enter any OTP only on the official site).
          </li>
          <li>3. Keep the official complaint number BBMP gives you. CivicSuno does not receive it.</li>
        </ol>
      </div>

      <div className="mt-5 grid gap-3">
        <a
          href={OFFICIAL_GRIEVANCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={copy}
          className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-brand px-4 text-center text-base font-semibold text-white shadow-float transition hover:bg-brand-600"
        >
          {t(lang, "continueOfficial")}
          <ExternalLink className="h-4 w-4 shrink-0" />
        </a>
        <p className="text-center text-xs text-muted">
          Opens {new URL(OFFICIAL_GRIEVANCE_URL).host} in a new tab and copies your complaint text.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={onAnother}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold text-navy shadow-card ring-1 ring-line/60 hover:bg-mist"
          >
            <Mic className="h-4 w-4" /> {t(lang, "reportAnother")}
          </button>
          <Link
            href="/complaints"
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold text-navy shadow-card ring-1 ring-line/60 hover:bg-mist"
          >
            <ListChecks className="h-4 w-4" /> {t(lang, "navMine")}
          </Link>
        </div>
      </div>
    </div>
  );
}
