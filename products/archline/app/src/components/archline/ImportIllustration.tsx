export function ImportIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 280 120" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g stroke="var(--al-ink-soft)" strokeWidth="1.2">
        <rect x="8" y="10" width="78" height="100" rx="8" fill="var(--al-node-bg)" />
        <path d="M20 28h40M20 40h52M20 52h30" strokeDasharray="2 3" />
      </g>
      <g strokeWidth="1.3">
        <rect x="20" y="64" width="24" height="16" rx="3" fill="var(--al-trace-bg)" stroke="var(--al-trace)" />
        <rect x="50" y="64" width="24" height="16" rx="3" fill="var(--al-added-bg)" stroke="var(--al-added)" />
        <rect x="20" y="86" width="24" height="16" rx="3" fill="var(--al-added-bg)" stroke="var(--al-added)" />
      </g>
      <path d="M96 60c18 0 22-0 38 0" stroke="var(--al-selected)" strokeWidth="1.5" strokeDasharray="4 3" />
      <path d="M130 55l6 5-6 5" stroke="var(--al-selected)" strokeWidth="1.5" />
      <g stroke="var(--al-selected)" strokeWidth="1.4" fill="var(--al-node-bg)">
        <rect x="146" y="50" width="30" height="20" rx="5" />
        <rect x="192" y="26" width="34" height="20" rx="5" />
        <rect x="192" y="74" width="34" height="20" rx="5" />
        <path d="M176 60l16-24M176 60l16 24" fill="none" />
        <path d="M226 36h14M226 84h14" fill="none" />
        <ellipse cx="256" cy="44" rx="14" ry="5" />
        <path d="M242 44v32c0 3 6 5 14 5s14-2 14-5V44" />
        <path d="M240 36c8 0 2 8 4 8M240 84c8 0 2-8 4-8" fill="none" />
      </g>
    </svg>
  );
}
