import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { ProjectTab } from "@/hooks/use-project";

const PART_NAMES = { model: "the model", architecture: "the architecture text", positions: "the positions" };
const box = "rounded-xl border px-3 py-2 text-sm";
const errorBox = `${box} border-destructive/30 bg-[var(--al-error-bg)] text-destructive`;
const infoBox = `${box} border-primary/30 bg-accent/50 text-accent-foreground`;

/**
 * What the diagram says about the text: behind the model while the text does not draw, the reason the `.arch` text
 * was refused, and the positions and lines that name nothing drawn (spec 071 FR-031 to FR-033, research R5).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(D) per render where D = diagnostics; the hook parses the text for the error once per pause
 * - Cyclomatic Complexity (CC): 7 counted by hand; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e follow.spec.ts and edges.spec.ts reach each branch; target >= 70%
 * - CRAP Score: 7.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function CanvasNotices({ p }: { p: ProjectTab }) {
  const o = p.opened;
  if (!o) return null;
  const refused = !o.ok ? o.diagnostics.filter((d) => d.severity === "error" && d.rule !== "model") : [];
  const unplaced = o.ok ? o.unplaced : [];
  const unnamed = o.ok ? o.diagnostics.filter((d) => d.severity !== "error") : [];
  return (
    <div className="space-y-2 px-4 pt-3" data-testid="canvas-notices">
      {p.behind && (
        <p role="status" className={infoBox} data-testid="behind">
          Behind the model{p.shown ? ": the diagram shows the last text that drew." : "."}
          <span className="mt-1 block font-mono text-xs">{p.behind}</span>
        </p>
      )}
      {refused.length > 0 && (
        <p role="alert" className={errorBox} data-testid="arch-refused">
          The architecture text was not applied: {refused[0].message}
        </p>
      )}
      {(unplaced.length > 0 || unnamed.length > 0) && (
        <p role="status" className={infoBox} data-testid="unplaced">
          Kept, though they name nothing in the diagram: {[...unplaced, ...unnamed.map((d) => d.message)].join("; ")}
        </p>
      )}
    </div>
  );
}

/**
 * The outcome of every store result (spec 071 FR-044, data-model.md Notices), and the read-only and unreadable cases.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 9 counted by hand; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e store-results.spec.ts and tabs.spec.ts reach each branch; target >= 70%
 * - CRAP Score: 9.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function ProjectNotices({ p }: { p: ProjectTab }) {
  const n = p.notice;
  const [discarding, setDiscarding] = useState(false);
  return (
    <div className="space-y-2" data-testid="project-notices">
      {n?.kind === "storage" && (
        <p role="alert" className={errorBox} data-testid="notice-storage">
          Couldn't save to browser storage (full or unavailable). Your work stays in this tab until it can be saved.
        </p>
      )}
      {n?.kind === "deleted" && (
        <div role="alert" className={errorBox} data-testid="notice-deleted">
          <p>This project was deleted in another tab. What is on screen is not saved.</p>
          <Button size="sm" className="mt-2 rounded-xl" onClick={p.saveAsNew}>
            Save as a new project
          </Button>
        </div>
      )}
      {n?.kind === "practice" && (
        <div role="status" className={infoBox} data-testid="notice-practice">
          <p>That project could not be opened here: it is a practice attempt, or it is not saved in this browser. This is a new project.</p>
          <Button size="sm" variant="outline" className="mt-2 rounded-xl" onClick={p.dismiss}>
            OK
          </Button>
        </div>
      )}
      {p.readOnly && (
        <p role="status" className={infoBox} data-testid="notice-read-only">
          This is a finished practice attempt, which eventline's app owns. It is shown read-only, and nothing here is saved.
        </p>
      )}
      {p.unreadable && (
        <div role="alert" className={errorBox} data-testid="notice-unreadable">
          <p>
            {p.unreadable === "newer"
              ? "This project's Architecture was saved by a newer productline, so it cannot be read here."
              : "This project's Architecture is damaged, so it cannot be read."}{" "}
            The model is unchanged.
          </p>
          <Button size="sm" variant="outline" className="mt-2 rounded-xl" onClick={() => setDiscarding(true)}>
            Discard the unreadable part
          </Button>
        </div>
      )}

      <AlertDialog open={discarding} onOpenChange={setDiscarding}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Discard the unreadable part?</AlertDialogTitle>
            <AlertDialogDescription>
              The model stays as it is. The Architecture saved with it is removed, and this cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction className="rounded-xl" onClick={p.discardUnreadable}>
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={n?.kind === "conflict"}>
        <AlertDialogContent className="rounded-2xl" data-testid="conflict-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Another tab changed this project</AlertDialogTitle>
            <AlertDialogDescription>
              This tab and another one both changed {n?.kind === "conflict" ? n.parts.map((x) => PART_NAMES[x]).join(" and ") : "it"}.
              Keep this tab's version, and the other one is saved as a new project; or load the other one, and this tab's
              changes are dropped.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl" onClick={p.loadTheirs}>
              Load the other one
            </AlertDialogCancel>
            <AlertDialogAction className="rounded-xl" onClick={p.keepMine}>
              Keep this tab's version
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
