import { useEffect } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router-dom";
import { Redo2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SkipLink } from "@/components/SkipLink";
import { Logo } from "@/components/productline/Logo";
import { Workspace, type DocumentController } from "@/components/archline/Workspace";
import { AppToaster } from "@/components/AppToaster";
import { ModelPanel } from "@/components/productline/ModelPanel";
import { ProjectBar } from "@/components/productline/ProjectBar";
import { CanvasNotices, ProjectNotices } from "@/components/productline/ProjectNotices";
import { ModelPage } from "@/components/model/ModelPage";
import { SideSwitch } from "@/components/productline/SideSwitch";
import { useChoice, useModelView, type ModelView } from "@/hooks/use-model-view";
import { useProject, type ProjectTab } from "@/hooks/use-project";

const WORDMARK: [string, string] = ["product", "line"];
const HOME = "productline home";

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

/**
 * The Model's side: the header with undo, the notices, and the text beside its drawing (spec 071 FR-021, spec 078 D6).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render apart from the Model panel
 * - Cyclomatic Complexity (CC): 9, in the key handler, measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e model-only.spec.ts, undo.spec.ts and layout.spec.ts reach each branch; target >= 70%
 * - CRAP Score: 9.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function ModelSide({ p, v }: { p: ProjectTab; v: ModelView }) {
  const [textHidden, setTextHidden] = useChoice("textHidden");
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
    <div className="model-alone min-h-[100dvh] bg-background">
      {/* The text may be hidden, and the address holds the project, so the link is followed here. */}
      <div
        onClick={(e) => {
          e.preventDefault();
          flushSync(() => setTextHidden("off"));
          document.getElementById("model")?.focus();
        }}
      >
        <SkipLink target="model">Skip to the model</SkipLink>
      </div>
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
      <main>
        <div className="notices">
          <ProjectNotices p={p} />
        </div>
        <ModelPage key={p.serial} p={p} v={v} textless={textHidden === "on"} onHide={(hide) => setTextHidden(hide ? "on" : "off")} />
      </main>
    </div>
  );
}

/**
 * productline's page: the Model's side, or Architecture's, archline's workspace with the Model as its first tab
 * (spec 071 FR-022, spec 078 D5).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render apart from the views
 * - Cyclomatic Complexity (CC): 2 counted by hand; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e layout.spec.ts reaches both; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 25
 * - Caching: none
 */
const Project = () => {
  const p = useProject();
  const v = useModelView(p);
  // FR-017: the tab's title names the open project.
  const name = p.record.name;
  useEffect(() => {
    document.title = `${name} - productline`;
  }, [name]);
  if (v.side === "model") return <ModelSide p={p} v={v} />;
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
      canvasNotice={
        <>
          <div className="px-4 pt-3">
            <SideSwitch v={v} />
          </div>
          <CanvasNotices p={p} />
        </>
      }
      projectBar={<ProjectBar p={p} tight="sm" />}
      modelPanel={
        <div className="flex grow flex-col space-y-4">
          {/* Below 1024 px this panel lies over the drawing and the switch above it. */}
          <div className="lg:hidden">
            <SideSwitch v={v} />
          </div>
          <ProjectNotices p={p} />
          <ModelPanel p={p} className="model-panel-fill" />
        </div>
      }
    />
  );
};

export default Project;
