import "./project-bar.css";

/** productline's own mark, one line through its three aspects, and its name (spec 069's mock). vite.config.ts puts it where archline's workspace draws archline's. */
export function Logo({ name = ["product", "line"] }: { name?: [string, string] }) {
  return (
    <span className="flex items-center gap-2 text-foreground">
      <svg viewBox="0 0 44 26" className="h-6 w-10 shrink-0" aria-hidden="true" data-testid="productline-mark">
        <path d="M2 20h7c6 0 6-14 13-14s7 14 13 14h7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <g stroke="currentColor" strokeWidth="2">
          <circle cx="9" cy="20" r="4" className="mark-model" />
          <circle cx="22" cy="6" r="4" className="mark-architecture" />
          <circle cx="35" cy="20" r="4" className="mark-screens" />
        </g>
      </svg>
      <span className="font-mono text-lg font-semibold tracking-tight">
        {name[0]}
        <span className="text-primary">{name[1]}</span>
      </span>
    </span>
  );
}
