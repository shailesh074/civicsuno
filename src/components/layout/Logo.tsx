export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cs-g" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F6BFF" />
          <stop offset="1" stopColor="#1B34C2" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#cs-g)" />
      {/* speech bubble tail + sound bars */}
      <path d="M11 31.5V27h-.5A3.5 3.5 0 0 1 7 23.5v-11A3.5 3.5 0 0 1 10.5 9h19a3.5 3.5 0 0 1 3.5 3.5v11a3.5 3.5 0 0 1-3.5 3.5H16z" fill="#fff" fillOpacity=".16" />
      <rect x="12" y="15" width="2.6" height="7" rx="1.3" fill="#fff" />
      <rect x="16.6" y="12" width="2.6" height="13" rx="1.3" fill="#fff" />
      <rect x="21.2" y="14" width="2.6" height="9" rx="1.3" fill="#fff" />
      <rect x="25.8" y="16.5" width="2.6" height="4" rx="1.3" fill="#fff" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="text-[17px] font-semibold tracking-tight text-navy">CivicSuno</span>
        <span className="mt-1 text-[11px] font-medium tracking-wide text-muted">by Bharatverse</span>
      </span>
    </span>
  );
}
