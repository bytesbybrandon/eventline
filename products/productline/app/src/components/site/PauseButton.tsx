import { Pause, Play } from "lucide-react";

/** Stops and restarts the dots on a drawing. It has to sit on an .al-sheet. */
export function PauseButton({ moving, onChange }: { moving: boolean; onChange: (moving: boolean) => void }) {
  const Icon = moving ? Pause : Play;
  return (
    <button
      type="button"
      onClick={() => onChange(!moving)}
      className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-foreground/50 bg-background px-4 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {moving ? "Pause traffic" : "Play traffic"}
    </button>
  );
}
