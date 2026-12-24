/** The lettered triangle engineers use to mark what a revision changed. */
export function RevTag({ letter, muted }: { letter: string; muted?: boolean }) {
  return (
    <svg viewBox="0 0 24 22" className="inline-block h-[0.95em] w-[1.05em] shrink-0" aria-hidden="true">
      <path
        d="M12 1.5L22.5 20.5H1.5Z"
        fill={muted ? "none" : "var(--al-pencil)"}
        stroke={muted ? "currentColor" : "var(--al-pencil)"}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <text x="12" y="17.6" textAnchor="middle" fontSize="11" fontWeight="700" fontFamily="var(--font-display)" fill={muted ? "currentColor" : "var(--al-pencil-ink)"}>
        {letter}
      </text>
    </svg>
  );
}
