import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  CloudOff,
  Download,
  FolderOpen,
  Link2,
  ListChecks,
  MoreHorizontal,
  PanelRight,
  Presentation,
  Redo2,
  RotateCcw,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  MODES,
  MODE_LABELS,
  PERSISTENCES,
  PERSISTENCE_LABELS,
  TOPOLOGIES,
  TOPOLOGY_LABELS,
  type Mode,
  type Persistence,
  type Topology,
} from "@/lib/archline";
import { Logo } from "./Logo";
import { cn } from "@/lib/utils";

interface Props {
  mode: Mode;
  onModeChange: (mode: Mode) => void;
  persistence: Persistence;
  onPersistenceChange: (persistence: Persistence) => void;
  topology: Topology;
  onTopologyChange: (topology: Topology) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Reset, Export JSON, Open JSON, Share and the docs item are archline's; each is hidden when absent (spec 071 FR-050). */
  onReset?: () => void;
  onExport?: () => void;
  onImportFile?: () => void;
  onShare?: () => void;
  docs?: boolean;
  /** The logo link's name, "archline home" unless given, and the wordmark, archline's unless given. */
  homeLabel?: string;
  wordmark?: [string, string];
  onFocus: () => void;
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  storageOk: boolean;
  /** Given, it follows the logo and says the saved state, so the "Not saved" badge is left out (spec 074 FR-008). */
  projectBar?: ReactNode;
}

/**
 * The workspace header. Below lg the three style toggles move into the Document menu, so the header fits a phone (#285).
 * Below 360 px its buttons, gaps and padding tighten, so it fits 320 px with 24 px targets (WCAG 1.4.10 and 2.5.8, #289).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(S) per render where S = style options (7)
 * - Cyclomatic Complexity (CC): 15 measured with ESLint's complexity rule, 14 before the projectBar test (1, plus the two panel-label ternaries, the storage warning and its projectBar test, the label default and the eight optional items and separators); target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e header-fit.spec.ts (320 to 1024 px), accessibility.spec.ts and style-and-reset.spec.ts reach every branch; target >= 70%
 * - CRAP Score: 13.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function AppHeader(p: Props) {
  const styles: StyleProps<string>[] = [
    {
      label: "Communication",
      value: p.mode,
      options: MODES,
      labels: MODE_LABELS,
      short: { eda: "EDA", "request-response": "Req/Res" },
      tip: {
        eda: "Components react to events asynchronously",
        "request-response": "Components call each other synchronously",
      },
      onChange: (v) => p.onModeChange(v as Mode),
    },
    {
      label: "Persistence",
      value: p.persistence,
      options: PERSISTENCES,
      labels: PERSISTENCE_LABELS,
      short: { "event-sourced": "ES", state: "State" },
      tip: {
        "event-sourced": "The store is an append-only log of events",
        state: "The store keeps current state; events, if any, travel on a bus",
      },
      onChange: (v) => p.onPersistenceChange(v as Persistence),
    },
    {
      label: "Topology",
      value: p.topology,
      options: TOPOLOGIES,
      labels: TOPOLOGY_LABELS,
      short: { monolith: "Mono", microservices: "Micro", serverless: "Fn" },
      tip: {
        monolith: "One API serves every command",
        microservices: "An API gateway routes to one service per eventline boundary",
        serverless: "Microservices that run as functions, one per command",
      },
      onChange: (v) => p.onTopologyChange(v as Topology),
    },
  ];
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-card/90 px-3 backdrop-blur max-xs:gap-1 max-xs:px-2 sm:px-4">
      <IconAction label={p.leftOpen ? "Hide design panel" : "Show design panel"} pressed={p.leftOpen} onClick={p.onToggleLeft}>
        <ListChecks className="h-4 w-4" />
      </IconAction>
      <Link to="/" aria-label={p.homeLabel ?? "archline home"} className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Logo name={p.wordmark} />
      </Link>
      {p.projectBar}
      {!p.projectBar && !p.storageOk && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              tabIndex={0}
              className="ml-1 hidden items-center gap-1 rounded-full border border-destructive/30 bg-[var(--al-error-bg)] px-2 py-0.5 text-2xs font-medium text-destructive sm:flex"
              data-testid="storage-warning"
            >
              <CloudOff className="h-3 w-3" aria-hidden="true" />
              Not saved
            </span>
          </TooltipTrigger>
          <TooltipContent>Browser storage is full or unavailable. Your work is in memory; export it to keep it.</TooltipContent>
        </Tooltip>
      )}

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {styles.map((s) => (
          <StyleToggle key={s.label} {...s} />
        ))}

        <div className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
        <IconAction label="Undo (Ctrl+Z)" onClick={p.onUndo} disabled={!p.canUndo}>
          <Undo2 className="h-4 w-4" />
        </IconAction>
        <IconAction label="Redo (Ctrl+Shift+Z)" onClick={p.onRedo} disabled={!p.canRedo}>
          <Redo2 className="h-4 w-4" />
        </IconAction>

        {p.onShare && (
          <Button variant="outline" size="sm" className="hidden h-9 rounded-xl md:inline-flex" onClick={p.onShare}>
            <Link2 className="mr-1.5 h-4 w-4" />
            Share link
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 rounded-xl max-xs:h-8 max-xs:w-8" aria-label="Document menu">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-xl">
            {styles.map((s) => (
              <StyleMenuGroup key={s.label} {...s} />
            ))}
            {p.onShare && (
              <DropdownMenuItem onSelect={p.onShare} className="rounded-lg">
                <Link2 className="mr-2 h-4 w-4" /> Copy share link
              </DropdownMenuItem>
            )}
            {p.onExport && (
              <DropdownMenuItem onSelect={p.onExport} className="rounded-lg">
                <Download className="mr-2 h-4 w-4" /> Export JSON
              </DropdownMenuItem>
            )}
            {p.onImportFile && (
              <DropdownMenuItem onSelect={p.onImportFile} className="rounded-lg">
                <FolderOpen className="mr-2 h-4 w-4" /> Import JSON…
              </DropdownMenuItem>
            )}
            {(p.onShare || p.onExport || p.onImportFile) && <DropdownMenuSeparator />}
            <DropdownMenuItem onSelect={p.onFocus} className="rounded-lg">
              <Presentation className="mr-2 h-4 w-4" /> Focus mode
            </DropdownMenuItem>
            {p.onReset && (
              <DropdownMenuItem onSelect={p.onReset} className="rounded-lg text-destructive focus:text-destructive">
                <RotateCcw className="mr-2 h-4 w-4" /> Reset to baseline…
              </DropdownMenuItem>
            )}
            {p.docs && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="rounded-lg">
                  <a href={`${import.meta.env.BASE_URL}docs`} target="_blank" rel="noreferrer">
                    <BookOpen className="mr-2 h-4 w-4" /> Documentation
                  </a>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <IconAction label="Focus mode (presentation)" onClick={p.onFocus} className="hidden sm:inline-flex">
          <Presentation className="h-4 w-4" />
        </IconAction>
        <IconAction label={p.rightOpen ? "Hide trace panel" : "Show trace panel"} pressed={p.rightOpen} onClick={p.onToggleRight}>
          <PanelRight className="h-4 w-4" />
        </IconAction>
      </div>
    </header>
  );
}

interface StyleProps<T extends string> {
  label: string;
  value: T;
  options: T[];
  labels: Record<T, string>;
  short: Record<T, string>;
  tip: Record<T, string>;
  onChange: (v: T) => void;
}

/**
 * One style as a toggle group in the header, shown from lg up; below lg the Document menu holds it (#285).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(K) per render where K = the style's options (2 or 3)
 * - Cyclomatic Complexity (CC): 3 counted by hand (1, plus the empty-value guard and the selected class); target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e style-and-reset.spec.ts selects and re-selects each style; target >= 70%
 * - CRAP Score: 3.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function StyleToggle<T extends string>({ label, value, options, labels, short, tip, onChange }: StyleProps<T>) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      aria-label={label}
      className="hidden rounded-xl border bg-background p-0.5 lg:flex"
    >
      {options.map((o) => (
        <Tooltip key={o}>
          <TooltipTrigger asChild>
            <ToggleGroupItem
              value={o}
              aria-label={labels[o]}
              data-selected={value === o}
              className={cn(
                "h-8 rounded-lg px-2 text-xs font-medium transition-colors lg:px-2.5",
                value === o
                  ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <span className="xl:hidden">{short[o]}</span>
              <span className="hidden xl:inline">{labels[o]}</span>
            </ToggleGroupItem>
          </TooltipTrigger>
          <TooltipContent>
            {label}: {labels[o]}. {tip[o]}.
          </TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
}

/**
 * One style as a radio group in the Document menu, shown only where the header hides its toggle (below lg, #285).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(K) per render where K = the style's options (2 or 3)
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 15
 * - Branch Coverage: 100% (no branches); not measured by node --test, which does not run the app's TSX; e2e header-fit.spec.ts opens it; target >= 70%
 * - CRAP Score: 1.0; threshold <= 25
 * - Caching: none
 */
function StyleMenuGroup<T extends string>({ label, value, options, labels, onChange }: StyleProps<T>) {
  return (
    <div className="lg:hidden">
      <DropdownMenuLabel className="text-xs text-muted-foreground">{label}</DropdownMenuLabel>
      <DropdownMenuRadioGroup aria-label={label} value={value} onValueChange={(v) => onChange(v as T)}>
        {options.map((o) => (
          <DropdownMenuRadioItem key={o} value={o} className="rounded-lg">
            {labels[o]}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
    </div>
  );
}

/**
 * An icon button with its label as a tooltip; it never shrinks, so a header too narrow for it overflows where a test sees it (#289).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 2 counted by hand (1, plus the pressed class); target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e header-fit.spec.ts presses and releases the panel buttons; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function IconAction({
  label,
  onClick,
  disabled,
  pressed,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("h-9 w-9 shrink-0 rounded-xl max-xs:h-8 max-xs:w-8", pressed && "bg-accent text-accent-foreground", className)}
          onClick={onClick}
          disabled={disabled}
          aria-label={label}
          aria-pressed={pressed}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
