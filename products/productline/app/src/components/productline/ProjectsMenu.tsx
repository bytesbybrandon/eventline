import { useRef } from "react";
import { ChevronDown, Copy, ExternalLink, FilePlus2, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ModeItem } from "./ModeButton";
import type { ProjectRow as Row } from "@/hooks/use-project";
import { eventlineAppHref } from "@/lib/eventline-app";
import { cn } from "@/lib/utils";

export interface MenuActions {
  open: (id: string) => void;
  create: () => void;
  rename: (row: Row) => void;
  duplicate: (row: Row) => void;
  remove: (row: Row) => void;
}

const when = (t: number) => new Date(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const icon = "h-8 w-8 shrink-0 justify-center rounded-lg p-0";

/**
 * One saved project in the menu (spec 074 FR-012): Open with its name and date, then Rename, Duplicate and Delete, each
 * named with the project; a practice attempt has Open, or a link to eventline's app while it runs, and Duplicate.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, while the menu is open)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 7 measured with ESLint's complexity rule; target <= 10
 * - Branch Coverage: not measured by node --test; e2e projects-menu.spec.ts reaches each branch; target >= 70%
 * - CRAP Score: 7.0 at full coverage; threshold <= 15
 * - Caching: none
 */
function ProjectRow({ row, a }: { row: Row; a: MenuActions }) {
  // The visible text is in the accessible name (WCAG 2.5.3), so "Open" is added for screen readers only.
  const label = (
    <span className="min-w-0 flex-1">
      <span className="sr-only">Open </span>
      <span className="block truncate font-medium">{row.name}</span>
      <span className="block text-2xs text-muted-foreground">
        {row.practice && "Practice, "}
        {when(row.updatedAt)}
      </span>
    </span>
  );
  return (
    <div role="group" aria-label={row.name} className="flex items-center gap-0.5" data-testid="project-row">
      {row.practice === "active" ? (
        <DropdownMenuItem asChild className="min-w-0 flex-1 rounded-lg">
          <a href={eventlineAppHref(row.id)}>
            {label}
            <span className="sr-only"> in eventline's app</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        </DropdownMenuItem>
      ) : (
        <DropdownMenuItem
          onSelect={() => a.open(row.id)}
          aria-current={row.open ? "true" : undefined}
          className={cn("min-w-0 flex-1 rounded-lg", row.open && "bg-accent/60")}
        >
          {label}
        </DropdownMenuItem>
      )}
      {!row.practice && (
        <DropdownMenuItem onSelect={() => a.rename(row)} aria-label={`Rename ${row.name}`} className={icon}>
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onSelect={() => a.duplicate(row)} aria-label={`Duplicate ${row.name}`} className={icon}>
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      </DropdownMenuItem>
      {!row.practice && (
        <DropdownMenuItem onSelect={() => a.remove(row)} aria-label={`Delete ${row.name}`} className={icon}>
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </DropdownMenuItem>
      )}
    </div>
  );
}

/**
 * The projects menu (spec 074 FR-010, FR-011): its trigger is the open project's name; the list is in the page only
 * while the menu is open, most recently changed first, the open one marked.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(P) per render while open where P = saved projects
 * - Cyclomatic Complexity (CC): 2 measured with ESLint's complexity rule; target <= 10
 * - Branch Coverage: not measured by node --test; e2e projects-menu.spec.ts reaches both; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function ProjectsMenu({ name, rows, actions: given }: { name: string; rows: Row[]; actions: MenuActions }) {
  // Opening or creating moves focus to the editor, so the menu must not take it back to its trigger (FR-013).
  const toEditor = useRef(false);
  const actions = {
    ...given,
    open: (id: string) => {
      toEditor.current = true;
      given.open(id);
    },
    create: () => {
      toEditor.current = true;
      given.create();
    },
  };
  return (
    // Not modal, so the rest of the page is not hidden from assistive technology while focus can still reach it.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-9 min-w-12 max-w-[12rem] gap-1 rounded-xl px-2 font-mono text-sm font-semibold max-xs:h-8 max-xs:px-1"
          aria-label={`Projects, open: ${name}`}
          title={name}
          data-testid="projects-menu"
        >
          <span className="truncate" data-testid="project-name">
            {name}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-80 max-w-[calc(100vw-1rem)] rounded-xl"
        data-testid="projects-list"
        onCloseAutoFocus={(e) => {
          if (toEditor.current) e.preventDefault();
          toEditor.current = false;
        }}
      >
        <DropdownMenuItem onSelect={actions.create} className="rounded-lg">
          <FilePlus2 className="mr-2 h-4 w-4" aria-hidden="true" /> New project
        </DropdownMenuItem>
        <ModeItem />
        {rows.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs text-muted-foreground">Saved projects</DropdownMenuLabel>
            <div className="max-h-80 overflow-y-auto">
              {rows.map((row) => (
                <ProjectRow key={row.id} row={row} a={actions} />
              ))}
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
