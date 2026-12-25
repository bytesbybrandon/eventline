import { SYSTEMS, type System } from "./systems";

/** Which example is on the sheet. The demands stay as they are, so systems can be compared under the same pressure. */
export function SystemPicker({ system, onPick }: { system: System; onPick: (next: System) => void }) {
  return (
    <fieldset className="flex items-center gap-4">
      <legend className="sr-only">Example system</legend>
      <span className="hidden text-[0.95rem] text-muted-foreground sm:block" aria-hidden="true">Pick a system</span>
      <div className="flex rounded-xl border border-foreground/40 bg-background p-1">
        {SYSTEMS.map((s) => (
          <label key={s.id} className="relative cursor-pointer">
            <input
              type="radio"
              name="example-system"
              value={s.id}
              checked={s.id === system.id}
              onChange={() => onPick(s)}
              className="peer sr-only"
            />
            <span className="flex h-10 items-center whitespace-nowrap rounded-lg px-4 font-semibold text-foreground transition-colors hover:bg-foreground/15 peer-checked:bg-foreground peer-checked:text-[var(--al-pencil-ink)] peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--al-pencil)]">
              {s.name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
