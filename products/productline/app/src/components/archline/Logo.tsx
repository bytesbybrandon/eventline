export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true" fill="none" stroke="hsl(var(--primary))" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 16h5" />
        <rect x="8" y="11" width="7" height="10" rx="2" />
        <path d="M15 16h2.5c1.5 0 1.5-7 3-7H22" />
        <path d="M17.5 16c1.5 0 1.5 7 3 7H22" />
        <rect x="22" y="5.5" width="7" height="7" rx="2" />
        <rect x="22" y="19.5" width="7" height="7" rx="2" />
      </svg>
      <span className="font-mono text-lg font-semibold tracking-tight text-foreground">
        arch<span className="text-primary">line</span>
      </span>
    </span>
  );
}
