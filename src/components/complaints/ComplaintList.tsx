"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Mic, Trash2 } from "lucide-react";
import { useApp } from "@/components/layout/AppProvider";
import { ComplaintCard } from "@/components/complaints/ComplaintCard";
import { useComplaints } from "@/hooks/useComplaints";
import { officialText } from "@/lib/complaint-engine";
import { OFFICIAL_GRIEVANCE_URL } from "@/lib/constants";
import { t } from "@/lib/i18n";
import { deleteComplaint } from "@/lib/storage";

export function ComplaintList() {
  const { language } = useApp();
  const complaints = useComplaints();
  const [copied, setCopied] = useState<string | null>(null);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">{t(language, "navMine")}</h1>
          <p className="mt-1.5 max-w-lg text-sm text-muted">
            Demo drafts saved with CivicSuno. These are not official BBMP complaints — file each one on the official
            platform to get an official complaint number.
          </p>
        </div>
        <Link
          href="/voice"
          className="flex min-h-11 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-white shadow-float hover:bg-brand-600"
        >
          <Mic className="h-4 w-4" /> {t(language, "navReport")}
        </Link>
      </div>

      {complaints.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-white/60 p-10 text-center">
          <p className="text-sm text-muted">{t(language, "noRecent")}</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {complaints.map((c) => (
            <ComplaintCard key={c.id} complaint={c} lang={language}>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-t border-line/70 pt-3 text-sm">
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(officialText(c, c.demoReferenceId));
                      setCopied(c.id);
                      setTimeout(() => setCopied(null), 2000);
                    } catch {
                      /* clipboard blocked */
                    }
                  }}
                  className="flex items-center gap-1.5 font-medium text-brand"
                >
                  {copied === c.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied === c.id ? t(language, "copied") : t(language, "copyText")}
                </button>
                <a
                  href={OFFICIAL_GRIEVANCE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 font-medium text-brand"
                >
                  <ExternalLink className="h-4 w-4" /> Official platform
                </a>
                <button
                  onClick={() => {
                    if (confirm(`Delete demo draft ${c.demoReferenceId} from this device?`)) deleteComplaint(c.id);
                  }}
                  className="ml-auto flex items-center gap-1.5 font-medium text-muted hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" /> Delete
                </button>
              </div>
            </ComplaintCard>
          ))}
        </div>
      )}
    </div>
  );
}
