import { contextsIn, titleOf, type ContextRow } from "@/lib/model/contexts-view";

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Every context as a card that opens it (spec 078 User Story 5): what it is for, what is in it, and whose events it uses. */
export function ContextOverview({ rows, onOpen }: { rows: ContextRow[]; onOpen: (context: string) => void }) {
  return (
    <section aria-label="Overview of the contexts" className="mb-cards" data-testid="overview">
      <p className="text-xs text-muted-foreground">{count(contextsIn(rows).length, "context")}. Open one, or find a name.</p>
      {rows.map((r) => (
        <button key={r.name} type="button" className="mb-card text-sm" onClick={() => onOpen(r.name)}>
          <b className="text-base">{titleOf(r.name, rows)}</b>
          {r.description && <span>{r.description}</span>}
          {!r.role && <span>Opens everything: eventline has no drawing of this part alone.</span>}
          <span className="text-muted-foreground">
            {count(r.commands, "command")}, {count(r.events, "event")}, {count(r.readmodels, "read model")}
          </span>
          {r.uses.length > 0 && <span className="text-muted-foreground">Uses events from {r.uses.map((name) => titleOf(name, rows)).join(", ")}</span>}
        </button>
      ))}
    </section>
  );
}
