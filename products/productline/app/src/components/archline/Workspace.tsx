import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Boxes, Database, FileCode2, FileInput, FileText, Gauge, LayoutGrid, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SkipLink } from "@/components/SkipLink";
import { AppToaster } from "@/components/AppToaster";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppHeader } from "@/components/archline/AppHeader";
import { ArchPanel } from "@/components/archline/ArchPanel";
import { CanvasHeader } from "@/components/archline/CanvasHeader";
import { ConfirmDialog, type ConfirmRequest } from "@/components/archline/ConfirmDialog";
import { DataPanel } from "@/components/archline/DataPanel";
import { DiagramCanvas } from "@/components/archline/DiagramCanvas";
import { ImportPanel } from "@/components/archline/ImportPanel";
import { LoadPanel } from "@/components/archline/LoadPanel";
import { MetricsPanel } from "@/components/archline/MetricsPanel";
import { ServicesPanel } from "@/components/archline/ServicesPanel";
import { ServiceScaling } from "@/components/archline/ServiceScaling";
import { ShareDialog, type ShareState } from "@/components/archline/ShareDialog";
import { SideDrawer } from "@/components/archline/SideDrawer";
import { Timeline } from "@/components/archline/Timeline";
import { TracePanel } from "@/components/archline/TracePanel";
import { WorkflowsPanel } from "@/components/archline/WorkflowsPanel";
import { useAnimatePreference } from "@/hooks/use-animate-preference";
import { useEngine } from "@/hooks/use-engine";
import {
  changeTitle,
  styleLabel,
  archReferences,
  clearPositions,
  decodeDocument,
  movePosition,
  type ArchDocument,
  type ImportedDraft,
  type Mode,
  type Persistence,
  type Topology,
  type Point,
  type Result,
  type Share,
  type Metrics,
  type View,
} from "@/lib/archline";
import type { Notice } from "@/lib/notice";
import { reportError } from "@/lib/report-error";
import { trafficOf } from "@/lib/traffic";

// A tab whose text box fills the panel; it still scrolls when the panel is too low.
const FILL_TAB = "mt-0 min-h-full flex-col p-4 data-[state=active]:flex";

// Two rows: the two texts a design is made of, then the tabs that write the second one.
// productline's build puts its Model tab, the text box, where archline's Import model tab is (spec 071 FR-022, FR-050).
const IMPORT_TAB = { value: "import", label: "Import model", icon: FileInput, span: "col-span-3" };
const MODEL_TAB = { value: "model", label: "Model", icon: FileText, span: "col-span-3" };
const DESIGN_TABS = [
  { value: "arch", label: "Arch", icon: FileCode2, span: "col-span-3" },
  { value: "load", label: "Load", icon: Gauge, span: "col-span-2" },
  { value: "services", label: "Services", icon: Boxes, span: "col-span-2" },
  { value: "data", label: "Data", icon: Database, span: "col-span-2" },
];

const hasContent = (d: ArchDocument) =>
  Boolean(d.draft) ||
  Object.keys(d.positions).length > 0 ||
  d.groupings.length > 0 ||
  d.stores.length > 0 ||
  d.operations.lines.length > 0 ||
  Boolean(d.tenancy || d.deadLetter || d.target || d.zones || d.operations.fallback) ||
  d.undos.length > 0 ||
  [d.scaling, d.compute, d.primaries, d.caches, d.cdn, d.workflows].some((choices) => Object.keys(choices).length > 0);

// These redraw most of the design, so highlighting what they added would light up nearly everything.
const REDRAWS = ["style", "persistence", "topology"].map((axis) => `architecture-${axis}-changed`);

const latestChange = (d: ArchDocument) => d.history[d.history.length - 1];

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

// What the workspace edits: a document with its undo list, saved somewhere by the page that wires it.
export interface DocumentController {
  doc: ArchDocument;
  view: View;
  stats: Metrics;
  commit: (next: ArchDocument) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  storageOk: boolean;
  /** archline's file and link actions; productline's build has neither (spec 071 FR-050). */
  exportDocument?: () => void;
  shareLinkFor?: (doc: ArchDocument) => { url: string; limit: number };
}

export interface WorkspaceProps {
  /** The hook that holds the document; the page passes the same one on every render. */
  useDocument: (onNotice: (n: Notice) => void) => DocumentController;
  /** The Model tab's content; without it the first tab is archline's Import model. */
  modelPanel?: ReactNode;
  /** archline's header items: Reset, Open JSON, Export JSON, Share and the docs. */
  documentActions?: boolean;
  /** The logo link's name and the wordmark. */
  homeLabel?: string;
  wordmark?: [string, string];
  /** Shown above the canvas, such as "Behind the model". */
  canvasNotice?: ReactNode;
  /** The header's project name, saved state and projects menu, right after the logo (spec 074 FR-008). */
  projectBar?: ReactNode;
}

/**
 * archline's workspace: the drawers, the canvas and every action on the document the page hands it (spec 071 research R3).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render apart from the view's own work
 * - Cyclomatic Complexity (CC): counted with the actions below, unchanged from src/pages/Index.tsx; target <= 15 each
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; the e2e suites cover it; target >= 70%
 * - CRAP Score: not measured; threshold <= 25
 * - Caching: none
 */
const WorkspaceBody = ({ useDocument, modelPanel, documentActions, homeLabel, wordmark, canvasNotice, projectBar }: WorkspaceProps) => {
  const archline = useEngine();
  const [announcement, setAnnouncement] = useState("");
  const announce = useCallback((message: string) => setAnnouncement(message), []);
  const onNotice = useCallback((n: Notice) => {
    setAnnouncement(n.message);
    if (n.tone === "error") toast.error(n.message, { duration: 10000 });
    else toast(n.message);
  }, []);

  const { doc, view, stats, commit: save, undo, redo, canUndo, canRedo, storageOk, exportDocument, shareLinkFor } = useDocument(onNotice);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<string | null>(null);
  const [selectedWorkflow, setSelectedWorkflow] = useState<string | null>(null);
  // The Model tab holds the text box, so it is open at every width (spec 071 FR-022).
  const [leftOpen, setLeftOpen] = useState(() => Boolean(modelPanel) || window.innerWidth >= 1024);
  const [rightOpen, setRightOpen] = useState(() => window.innerWidth >= 1280);
  const [leftTab, setLeftTab] = useState(modelPanel ? "model" : "import");
  const leftTabs = [modelPanel ? MODEL_TAB : IMPORT_TAB, ...DESIGN_TABS];
  const [rightTab, setRightTab] = useState("trace");
  const [focus, setFocus] = useState(false);
  const [fitSignal, setFitSignal] = useState(0);
  const [snap, setSnap] = useState(true);
  const [animate, setAnimate] = useAnimatePreference();
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [share, setShare] = useState<ShareState>(null);
  const jsonInput = useRef<HTMLInputElement>(null);

  // Drop selections that no longer exist after undo, reset or import.
  useEffect(() => {
    if (selectedNodeId && !view.nodes.some((n) => n.id === selectedNodeId)) setSelectedNodeId(null);
    if (selectedEntry && !view.timeline.some((t) => t.id === selectedEntry)) setSelectedEntry(null);
    if (selectedRef && !view.nodes.some((n) => n.sourceRefs.includes(selectedRef))) setSelectedRef(null);
    if (selectedWorkflow && !view.workflows.some((w) => w.name === selectedWorkflow)) setSelectedWorkflow(null);
  }, [view, selectedNodeId, selectedEntry, selectedRef, selectedWorkflow]);

  const tracedIds = useMemo(
    () =>
      new Set(
        selectedRef
          ? view.nodes.filter((n) => n.sourceRefs.includes(selectedRef)).map((n) => n.id)
          : view.workflows.find((w) => w.name === selectedWorkflow)?.nodeIds,
      ),
    [view, selectedRef, selectedWorkflow],
  );
  const entry = view.timeline.find((t) => t.id === selectedEntry);
  // What the entry added or changed that is still in the diagram.
  const addedIds = useMemo(() => {
    const touched = new Set(entry && [...entry.changes.nodesAdded, ...entry.changes.nodesChanged].map((n) => n.id));
    return new Set(view.nodes.filter((n) => touched.has(n.id)).map((n) => n.id));
  }, [view, entry]);
  const addedGroups = useMemo(() => new Set(entry?.changes.groupsAdded ?? []), [entry]);

  const clearSelection = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedRef(null);
    setSelectedEntry(null);
    setSelectedWorkflow(null);
  }, []);

  // Saves a change. One that added something is highlighted, unless the user is tracing something else.
  const commit = (next: ArchDocument) => {
    save(next);
    const latest = latestChange(next);
    if (!latest || latest.id === latestChange(doc)?.id) return;
    const highlight = latest.changes.nodesAdded.length > 0 && !REDRAWS.includes(latest.name) && !selectedRef && !selectedWorkflow;
    setSelectedEntry(highlight ? latest.id : null);
  };

  const replaceDocument = (next: ArchDocument, message: string) => {
    commit(next);
    clearSelection();
    setFitSignal((s) => s + 1);
    announce(message);
  };

  const confirmIfContent = (request: ConfirmRequest) => (hasContent(doc) ? setConfirm(request) : request.onConfirm());

  // ---- Actions ----

  const changeMode = (mode: Mode) => {
    const r = archline.changeStyle(doc, mode);
    if (!r.ok) return toast.error(r.error.message);
    commit(r.value);
    announce(`Style changed to ${styleLabel(r.value)}.`);
  };

  const changePersistence = (persistence: Persistence) => {
    const r = archline.changePersistence(doc, persistence);
    if (!r.ok) return toast.error(r.error.message);
    commit(r.value);
    announce(`Style changed to ${styleLabel(r.value)}.`);
  };

  const changeTopology = (topology: Topology) => {
    const r = archline.changeTopology(doc, topology);
    if (!r.ok) return toast.error(r.error.message);
    commit(r.value);
    announce(`Style changed to ${styleLabel(r.value)}.`);
  };

  const groupServices = (grouping: { label: string; services: string[]; share: Share }) => {
    const r = archline.groupServices(doc, grouping);
    if (r.ok) {
      commit(r.value);
      announce(`Grouped ${grouping.services.length} services as ${grouping.label.trim()}.`);
    }
    return r;
  };

  const ungroupServices = (groupId: string) => {
    const r = archline.ungroupServices(doc, groupId);
    if (!r.ok) return toast.error(r.error.message);
    commit(r.value);
    announce("Grouping removed. Those services have their own stores again.");
  };

  const editArch = (text: string) => {
    const r = archline.editArch(doc, text);
    if (r.ok) {
      commit(r.value!);
      announce(`Applied the architecture text. Style: ${styleLabel(r.value!)}.`);
    }
    return r;
  };

  // Commits an accepted change and announces it; a rejected one shows why. Returns whether it was accepted.
  const commitResult = (r: Result<ArchDocument>, message: string) => {
    if (!r.ok) {
      toast.error(r.error!.message);
      return false;
    }
    commit(r.value!);
    announce(message);
    return true;
  };

  const serviceName = (key: string) => view.compute.find((c) => c.id === key)?.name ?? key;

  const scaleService = (service: string, instances: number) => {
    const r = archline.scaleService(doc, { service, instances });
    if (!r.ok) return toast.error(r.error!.message);
    commit(r.value!);
    announce(`${serviceName(service)} runs ${instances} instance${instances === 1 ? "" : "s"}, whatever the load.`);
  };

  const resetServiceScale = (service: string) => {
    const r = archline.resetServiceScale(doc, service);
    if (!r.ok) return toast.error(r.error!.message);
    commit(r.value!);
    announce(`${serviceName(service)} follows its load again.`);
  };

  const requestReset = () =>
    setConfirm({
      title: "Reset to the baseline?",
      description:
        "This discards the imported model, manual positions, the timeline and the choices made in the Load, Services and Data tabs, and returns to the default event-driven, event-sourced, monolith style. You can undo this.",
      confirmLabel: "Reset",
      onConfirm: () => replaceDocument(archline.initialState(), "Reset to the baseline."),
    });

  const importModel = (imported: ImportedDraft) =>
    confirmIfContent({
      title: "Replace the current model?",
      description:
        "Importing replaces the current model and clears its manual positions, timeline and the choices made in the Load, Services and Data tabs. You can undo this.",
      confirmLabel: "Import",
      onConfirm: () => {
        const r = archline.importDraft(doc, imported);
        if (!r.ok) return toast.error(r.error.message);
        replaceDocument(r.value, `Imported the eventline model ${imported.source.name}.`);
        toast.success(`Imported ${imported.source.name}`);
        if (window.innerWidth < 1024) setLeftOpen(false);
      },
    });

  // No confirmation: an update keeps positions and the architecture text, and it can be undone.
  const updateModel = (imported: ImportedDraft) => {
    const r = archline.updateModel(doc, imported);
    if (!r.ok) return toast.error(r.error.message);
    commit(r.value);
    announce(`Updated the eventline model ${imported.source.name}. Positions and the architecture text were kept.`);
    toast.success(`Updated ${imported.source.name}`);
  };

  const openJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    let text: string;
    try {
      text = await file.text();
    } catch (error) {
      reportError(error, "a JSON file couldn't be read");
      return onNotice({ tone: "error", message: `Couldn't read ${file.name}. Nothing changed.` });
    }
    const r = decodeDocument(text);
    if (!r.ok) return onNotice({ tone: "error", message: `Couldn't open ${file.name}: ${r.error.message}. Nothing changed.` });
    confirmIfContent({
      title: "Replace the current document?",
      description: `Opening ${file.name} replaces the current model, architecture text and positions. You can undo this.`,
      confirmLabel: "Open",
      onConfirm: () => {
        replaceDocument(r.value, `Opened ${file.name}.`);
        toast.success(`Opened ${file.name}`);
      },
    });
  };

  const exportJson = () => {
    exportDocument?.();
    announce("Exported the document as JSON.");
  };

  const shareLink = async () => {
    if (!shareLinkFor) return;
    const { url, limit } = shareLinkFor(doc);
    if (url.length > limit) {
      setShare({ kind: "too-long", length: url.length, limit });
      announce("The share link would be too long. Export JSON instead.");
      return;
    }
    if (!navigator.clipboard?.writeText) return setShare({ kind: "manual-copy", url });
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Share link copied");
      announce("Share link copied to the clipboard.");
    } catch (error) {
      reportError(error, "the share link couldn't be copied");
      setShare({ kind: "manual-copy", url });
    }
  };

  const moveNode = (id: string, p: Point) => commit(movePosition(doc, id, p));

  const autoLayout = () => {
    if (Object.keys(doc.positions).length) commit(clearPositions(doc));
    setFitSignal((s) => s + 1);
    announce("Auto-layout applied; manual positions cleared.");
  };

  const selectNode = (id: string | null) => {
    setSelectedNodeId(id);
    if (id) {
      setRightTab("trace");
      setRightOpen(true);
    }
  };

  const selectRef = (ref: string | null) => {
    setSelectedRef(ref);
    setSelectedWorkflow(null);
    if (ref) setSelectedEntry(null);
  };

  const selectEntry = (id: string | null) => {
    setSelectedEntry(id);
    setSelectedWorkflow(null);
    if (id) setSelectedRef(null);
  };

  const highlightWorkflow = (name: string | null) => {
    clearSelection();
    setSelectedWorkflow(name);
    if (name) announce(`Highlighted the workflow ${name}.`);
  };

  const toggleFocus = useCallback(() => {
    setFocus((f) => !f);
    setFitSignal((s) => s + 1);
  }, []);

  // The time the diagram follows the text is measured in productline's build from this mark (spec 071 SC-001, research R8).
  useEffect(() => {
    if (import.meta.env.MODE === "productline") performance.mark("pl:drawn");
  }, [view]);

  // ---- Keyboard shortcuts ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !isTyping(e.target)) {
        const k = e.key.toLowerCase();
        if (k === "z" && !e.shiftKey) { e.preventDefault(); undo(); return; }
        if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); redo(); return; }
      }
      if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("[role=dialog],[role=alertdialog],[role=menu]")) {
        if (focus) toggleFocus();
        else clearSelection();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, focus, toggleFocus, clearSelection]);

  const highlight = entry
    ? {
        tone: "added" as const,
        text: addedIds.size || addedGroups.size ? `Changed by: ${changeTitle(entry.name)}` : `Nothing to highlight: ${changeTitle(entry.name)}`,
      }
    : selectedRef
      ? { tone: "trace" as const, text: `Stands for ${selectedRef}` }
      : selectedWorkflow
        ? { tone: "trace" as const, text: `Workflow ${selectedWorkflow}` }
        : null;

  const canvasControls = (
    <>
      <div className="flex items-center gap-2 rounded-xl px-2">
        <Switch id="animate-toggle" checked={animate} onCheckedChange={setAnimate} />
        <Label htmlFor="animate-toggle" className="cursor-pointer text-xs">
          Animate
        </Label>
      </div>
      <div className="flex items-center gap-2 rounded-xl px-2">
        <Switch id="snap-toggle" checked={snap} onCheckedChange={setSnap} />
        <Label htmlFor="snap-toggle" className="cursor-pointer text-xs">
          Snap
        </Label>
      </div>
      <Button variant="ghost" size="sm" className="h-8 rounded-xl text-xs [@media(pointer:coarse)]:h-11" onClick={autoLayout}>
        <LayoutGrid className="mr-1.5 h-3.5 w-3.5" />
        Auto-layout
      </Button>
    </>
  );

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-background">
      <SkipLink target="diagram-region">Skip to diagram</SkipLink>
      {!focus && (
        <AppHeader
          mode={doc.mode}
          onModeChange={changeMode}
          persistence={doc.persistence}
          onPersistenceChange={changePersistence}
          topology={doc.topology}
          onTopologyChange={changeTopology}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          onReset={documentActions ? requestReset : undefined}
          onExport={documentActions ? exportJson : undefined}
          onImportFile={documentActions ? () => jsonInput.current?.click() : undefined}
          onShare={documentActions ? shareLink : undefined}
          docs={documentActions}
          homeLabel={homeLabel}
          wordmark={wordmark}
          onFocus={toggleFocus}
          leftOpen={leftOpen}
          rightOpen={rightOpen}
          onToggleLeft={() => setLeftOpen((o) => !o)}
          onToggleRight={() => setRightOpen((o) => !o)}
          storageOk={storageOk}
          projectBar={projectBar}
        />
      )}

      <main className="relative flex min-h-0 flex-1">
        <SideDrawer side="left" label="Model and design" open={leftOpen && !focus} onClose={() => setLeftOpen(false)}>
          <Tabs value={leftTab} onValueChange={setLeftTab} className="flex min-h-0 flex-1 flex-col">
            <TabsList className="ml-4 mr-12 mt-3 grid h-auto shrink-0 grid-cols-6 gap-1 rounded-xl lg:mr-4">
              {leftTabs.map(({ value, label, icon: Icon, span }) => (
                <TabsTrigger key={value} value={value} className={`${span} h-12 flex-col gap-1 rounded-lg px-1 py-1 text-xs`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {modelPanel ? (
                <TabsContent value="model" className={FILL_TAB}>
                  {modelPanel}
                </TabsContent>
              ) : (
                <TabsContent value="import" className={FILL_TAB}>
                  <ImportPanel current={doc.draft?.source ?? null} onImport={importModel} onUpdate={updateModel} />
                </TabsContent>
              )}
              <TabsContent value="load" className="mt-0 p-4">
                <LoadPanel
                  doc={doc}
                  view={view}
                  onTarget={(target) => {
                    const r = archline.setTarget(doc, target);
                    if (r.ok) commitResult(r, r.value!.target ? `The availability target is ${r.value!.target}%.` : "Removed the availability target.");
                    return r;
                  }}
                  onZones={(zones) => {
                    const r = archline.setZones(doc, zones ? Number(zones) : null);
                    if (r.ok) commitResult(r, zones ? `The design runs in ${zones} zones.` : "Removed the number of zones.");
                    return r;
                  }}
                  onResponseTime={(slo) => {
                    const r = archline.setResponseTime(doc, slo);
                    if (r.ok) commitResult(r, slo ? `The response time is ${slo}.` : "Removed the response time.");
                    return r;
                  }}
                  onDefault={(scale) => {
                    const r = archline.setDefaultLoad(doc, scale);
                    if (r.ok) commitResult(r, scale ? `The default load is ${scale}.` : "Removed the default load.");
                    return r;
                  }}
                  onOperation={(operation) => {
                    const r = archline.setOperation(doc, operation);
                    if (r.ok) commitResult(r, `Changed the load of ${operation.operation}.`);
                    return r;
                  }}
                  onFailure={(failure) => {
                    const r = archline.setFailure(doc, failure);
                    if (r.ok) commitResult(r, `Changed what happens when ${failure.operation} fails.`);
                    return r;
                  }}
                  onDeadLetter={(after) => {
                    const r = archline.setDeadLetter(doc, after ? Number(after) : null);
                    if (r.ok) commitResult(r, after ? `Messages go to a dead-letter queue after ${after} tries.` : "Removed the dead-letter queue.");
                    return r;
                  }}
                />
              </TabsContent>
              <TabsContent value="arch" className={FILL_TAB}>
                <ArchPanel doc={doc} onApply={editArch} />
              </TabsContent>
              <TabsContent value="services" className="mt-0 space-y-6 p-4">
                <ServicesPanel doc={doc} onGroup={groupServices} onUngroup={ungroupServices} />
                <WorkflowsPanel
                  view={view}
                  commands={archReferences(doc.draft).commands.map((c) => c.name)}
                  highlighted={selectedWorkflow}
                  onHighlight={highlightWorkflow}
                  onStyle={(workflow, style) => commitResult(archline.setWorkflow(doc, { workflow, style }), `${workflow} is ${style}.`)}
                  onUndo={(command, by) => commitResult(archline.setUndo(doc, { command, by }), `Changed what undoes ${command}.`)}
                />
                <ServiceScaling
                  view={view}
                  onScale={scaleService}
                  onReset={resetServiceScale}
                  onRuntime={(c, on) => commitResult(archline.setRuntime(doc, { target: c.key, on }), `${c.name} runs on ${on}.`)}
                />
              </TabsContent>
              <TabsContent value="data" className="mt-0 p-4">
                <DataPanel
                  doc={doc}
                  view={view}
                  onCreateStore={(store) => {
                    const r = archline.setStore(doc, store);
                    if (r.ok) commitResult(r, `Created the store ${store.label.trim()}.`);
                    return r;
                  }}
                  onChangeStore={(store) => commitResult(archline.setStore(doc, store), `Changed the store ${store.label}.`)}
                  onRemoveStore={(store) => commitResult(archline.removeStore(doc, store.id), `Removed the store ${store.label}.`)}
                  onChangePrimary={(name, primary) => commitResult(archline.setPrimary(doc, primary), `Changed ${name}.`)}
                  onChangeCache={(cache) => commitResult(archline.setCache(doc, cache), "Changed the cache.")}
                  onChangeCdn={(readModel, on, ttl) => commitResult(archline.setCdn(doc, { readModel, on, ttl }), on ? "Changed the CDN." : "Removed it from the CDN.")}
                  onChangeTenancy={(tenancy) => {
                    const r = archline.setTenancy(doc, tenancy);
                    if (r.ok) commitResult(r, tenancy.model ? `Tenancy is ${tenancy.model} by ${tenancy.field}.` : "The design has one tenant.");
                    return r;
                  }}
                />
              </TabsContent>
            </div>
          </Tabs>
        </SideDrawer>

        <section id="diagram-region" aria-label="Architecture" className="flex min-w-0 flex-1 flex-col outline-none" tabIndex={-1}>
          {!focus && canvasNotice}
          {!focus && (
            <CanvasHeader
              view={view}
              selectedRef={selectedRef}
              highlight={highlight}
              onSelectRef={selectRef}
              onClearHighlight={clearSelection}
              addedGroups={addedGroups}
            />
          )}
          <div className="relative min-h-0 flex-1">
            <DiagramCanvas
              view={view}
              positions={doc.positions}
              selectedNodeId={selectedNodeId}
              tracedIds={tracedIds}
              addedIds={addedIds}
              snap={snap}
              traffic={animate ? trafficOf(view, stats) : null}
              fitSignal={fitSignal}
              controls={canvasControls}
              onSelectNode={(id) => selectNode(id === selectedNodeId ? null : id)}
              onMoveNode={moveNode}
            />
            {focus && (
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3">
                <div className="pointer-events-auto rounded-2xl border bg-card/95 px-4 py-2 shadow-sm">
                  <p className="font-mono text-sm font-semibold">{view.sources[0]?.name ?? "baseline"}</p>
                  <p className="text-xs text-muted-foreground">
                    {styleLabel(doc)} · {stats.traffic} · {stats.availability}% ·{" "}
                    {stats.components} components{stats.zones ? ` · ${stats.zones} zones` : ""}
                  </p>
                </div>
                <Button onClick={toggleFocus} className="pointer-events-auto rounded-xl shadow-md" autoFocus>
                  <Minimize2 className="mr-1.5 h-4 w-4" />
                  Exit focus <span className="ml-1.5 hidden font-mono text-xs opacity-80 sm:inline">Esc</span>
                </Button>
              </div>
            )}
          </div>
        </section>

        <SideDrawer side="right" label="Trace, timeline and metrics" open={rightOpen && !focus} onClose={() => setRightOpen(false)}>
          <Tabs value={rightTab} onValueChange={setRightTab} className="flex min-h-0 flex-1 flex-col">
            <TabsList className="mx-4 mt-3 grid h-10 grid-cols-3 rounded-xl lg:mr-4 mr-12">
              <TabsTrigger value="trace" className="rounded-lg">Trace</TabsTrigger>
              <TabsTrigger value="timeline" className="rounded-lg">Timeline</TabsTrigger>
              <TabsTrigger value="metrics" className="rounded-lg">Metrics</TabsTrigger>
            </TabsList>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <TabsContent value="trace" className="mt-0 p-4">
                <TracePanel
                  view={view}
                  selectedNodeId={selectedNodeId}
                  selectedRef={selectedRef}
                  tracedIds={tracedIds}
                  addedIds={addedIds}
                  onSelectNode={selectNode}
                  onSelectRef={selectRef}
                  onClear={clearSelection}
                />
              </TabsContent>
              <TabsContent value="timeline" className="mt-0 p-4">
                <Timeline timeline={view.timeline} sources={view.sources} selectedId={selectedEntry} onSelect={selectEntry} />
              </TabsContent>
              <TabsContent value="metrics" className="mt-0 p-4">
                <MetricsPanel stats={stats} />
              </TabsContent>
            </div>
          </Tabs>
        </SideDrawer>
      </main>

      {documentActions && (
        <input
          ref={jsonInput}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={openJsonFile}
          data-testid="json-file-input"
        />
      )}
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
      {documentActions && <ShareDialog state={share} onClose={() => setShare(null)} onExport={exportJson} />}
      <div aria-live="polite" role="status" className="sr-only" data-testid="announcer">
        {announcement}
      </div>
    </div>
  );
};

/**
 * The workspace with its toasts and tooltips, which load with it and not with the landing page or the docs (#276).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 15
 * - Branch Coverage: 100% (no branches); not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 1.0; threshold <= 25
 * - Caching: none
 */
export const Workspace = (props: WorkspaceProps) => (
  <TooltipProvider>
    <Toaster />
    <AppToaster />
    <WorkspaceBody {...props} />
  </TooltipProvider>
);
