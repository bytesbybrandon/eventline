import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Redo2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SkipLink } from "@/components/SkipLink";
import { Logo } from "@/components/archline/Logo";
import { Workspace, type DocumentController } from "@/components/archline/Workspace";
import { AppToaster } from "@/components/AppToaster";
import { ModelPanel } from "@/components/productline/ModelPanel";
import { ProjectBar } from "@/components/productline/ProjectBar";
import { CanvasNotices, ProjectNotices } from "@/components/productline/ProjectNotices";
import { useProject, type ProjectTab } from "@/hooks/use-project";

const WORDMARK: [string, string] = ["product", "line"];
const HOME = "productline home";

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

/**
 * The Model alone, while Architecture is off: the header with undo, the notices, and the Model (spec 071 FR-021).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render apart from the Model panel
 * - Cyclomatic Complexity (CC): 5 counted by hand (1, and the key handler's four tests); target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e model-only.spec.ts and undo.spec.ts reach each branch; target >= 70%
 * - CRAP Score: 6.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function ModelAlone({ p }: { p: ProjectTab }) {
  const { undo, redo } = p;
  // Ctrl+Z outside a text field is the project's undo; inside the text box it is the browser's (spec 069 FR-021).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || isTyping(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);
  return (
    <div className="min-h-[100dvh] bg-background">
      <SkipLink target="model" />
      <header className="flex h-14 items-center gap-2 border-b bg-card/90 px-3 sm:px-4">
        <Link to="/" aria-label={HOME} className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Logo name={WORDMARK} />
        </Link>
        <ProjectBar p={p} />
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl" aria-label="Undo (Ctrl+Z)" onClick={undo} disabled={!p.canUndo}>
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl" aria-label="Redo (Ctrl+Shift+Z)" onClick={redo} disabled={!p.canRedo}>
            <Redo2 className="h-4 w-4" />
          </Button>
        </div>
      </header>
      <AppToaster />
      <main id="model" tabIndex={-1} className="mx-auto max-w-3xl space-y-4 px-4 py-6 outline-none">
        <ProjectNotices p={p} />
        <ModelPanel p={p} />
      </main>
    </div>
  );
}

/**
 * productline's page: the Model alone, or archline's workspace with the Model as its first tab (spec 071 FR-022).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render apart from the views
 * - Cyclomatic Complexity (CC): 2 counted by hand; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e add-architecture.spec.ts reaches both; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 25
 * - Caching: none
 */
const Project = () => {
  const p = useProject();
  // FR-017: the tab's title names the open project.
  const name = p.record.name;
  useEffect(() => {
    document.title = `${name} - productline`;
  }, [name]);
  if (!p.on) return <ModelAlone p={p} />;
  const controller: DocumentController = {
    doc: p.doc,
    view: p.view,
    stats: p.stats,
    commit: p.commit,
    undo: p.undo,
    redo: p.redo,
    canUndo: p.canUndo,
    canRedo: p.canRedo,
    // The project bar says when storage fails, so the header's own badge stays away (spec 074 FR-008).
    storageOk: true,
  };
  return (
    <Workspace
      useDocument={() => controller}
      homeLabel={HOME}
      wordmark={WORDMARK}
      canvasNotice={<CanvasNotices p={p} />}
      projectBar={<ProjectBar p={p} tight="sm" />}
      modelPanel={
        <div className="space-y-4">
          <ProjectNotices p={p} />
          <ModelPanel p={p} />
        </div>
      }
    />
  );
};

export default Project;
