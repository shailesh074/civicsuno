"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListChecks, Mic } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { useApp } from "@/components/layout/AppProvider";
import { t } from "@/lib/i18n";

export function Header() {
  const path = usePathname();
  const { language } = useApp();
  const links = [
    { href: "/voice", label: t(language, "navReport"), icon: Mic },
    { href: "/complaints", label: t(language, "navMine"), icon: ListChecks },
  ];
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label="CivicSuno home" className="shrink-0">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          {links.map(({ href, label, icon: Icon }) => {
            const active = path === href;
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={`flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium transition-colors ${
                  active ? "bg-mist text-brand" : "text-muted hover:bg-white hover:text-navy"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}
          <div className="ml-1 hidden md:block">
            <LanguageSwitcher size="sm" />
          </div>
        </nav>
      </div>
    </header>
  );
}
