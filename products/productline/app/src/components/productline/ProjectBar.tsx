import { flushSync } from "react-dom";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog, type ConfirmRequest } from "@/components/archline/ConfirmDialog";
import { ModeButton } from "./ModeButton";
import { ProjectsMenu } from "./ProjectsMenu";
import type { ProjectRow, ProjectTab, SavedState } from "@/hooks/use-project";
import { cn } from "@/lib/utils";
import "./project-bar.css";

const MAX_NAME = 120;
const UNDO_MS = 10_000;
// The word on a phone; the whole state stays for screen readers (FR-054).
const SHORT: Record<SavedState, string> = {
  "Not saved: changed in another tab": "Not saved",
  "Not saved: deleted in another tab": "Not saved",
  "Not saved: storage full or blocked": "Not saved",
  Draft: "Draft",
  Saving: "Saving",
  Saved: "Saved",
};

/**
 * The header's project: the projects menu under the project's name, and its saved state in words (spec 074 FR-010 to
 * FR-017), with the rename dialog, the delete confirmation and the messages of each action.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(P) per render where P = saved projects, through the menu
 * - Cyclomatic Complexity (CC): 3, and 3 in remove, measured with ESLint's complexity rule; target <= 10
 * - Branch Coverage: not measured by node --test; e2e projects-menu.spec.ts reaches each branch; target >= 70%
 * - CRAP Score: 3.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function ProjectBar({ p, tight }: { p: ProjectTab; tight?: "sm" }) {
  const [renaming, setRenaming] = useState<ProjectRow | null>(null);
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const state = p.savedState;
  const failed = (what: string, reason: string | null) => reason && toast.error(`${what}: ${reason}.`, { duration: UNDO_MS });

  const saveName = () => {
    const trimmed = name.trim();
    if (!renaming || !trimmed) return;
    failed(`${renaming.name} was not renamed`, p.rename(renaming.id, trimmed));
    setRenaming(null);
  };
  const remove = (row: ProjectRow) => {
    // Deleting the open project can change the side, and each side has its own messages: the new one is there before the message is.
    const r = flushSync(() => p.remove(row.id));
    if ("error" in r) return failed(`${row.name} was not deleted`, r.error);
    toast(`${row.name} deleted.`, {
      duration: UNDO_MS,
      action: { label: "Undo", onClick: () => failed(`${row.name} was not restored`, r.restore()) },
    });
  };

  return (
    <div className="project-bar flex min-w-0 items-center gap-1" data-tight={tight}>
      <ProjectsMenu
        name={p.record.name}
        rows={p.projects}
        actions={{
          open: p.pick,
          create: p.newProject,
          rename: (row) => {
            setName(row.name);
            setRenaming(row);
          },
          duplicate: (row) => failed(`${row.name} was not duplicated`, p.duplicate(row.id)),
          remove: (row) =>
            setConfirm({
              title: `Delete ${row.name}?`,
              description: "The project and everything in it is removed from this browser. You can undo it for 10 seconds.",
              confirmLabel: "Delete",
              onConfirm: () => remove(row),
            }),
        }}
      />
      <span
        className={cn("shrink-0 whitespace-nowrap text-2xs font-medium", state.startsWith("Not saved") ? "text-destructive" : "text-muted-foreground")}
        data-testid="saved-state"
        data-state={state}
      >
        <span className="sm:hidden" aria-hidden="true">
          {SHORT[state]}
        </span>
        <span className="max-sm:sr-only">{state}</span>
      </span>
      <ModeButton />

      <Dialog open={renaming !== null} onOpenChange={(o) => !o && setRenaming(null)}>
        <DialogContent className="rounded-2xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveName();
            }}
            className="space-y-4"
          >
            <DialogHeader>
              <DialogTitle>Rename {renaming?.name}</DialogTitle>
              <DialogDescription>The name no longer follows the model's system line.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="project-new-name">Name</Label>
              <Input id="project-new-name" value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} autoFocus />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" className="rounded-xl" onClick={() => setRenaming(null)}>
                Cancel
              </Button>
              <Button type="submit" className="rounded-xl" disabled={!name.trim()}>
                Rename
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
