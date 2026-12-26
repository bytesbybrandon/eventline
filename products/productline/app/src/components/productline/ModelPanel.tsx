import { useId, useRef } from "react";
import { toast } from "sonner";
import { Layers, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FindingMarks } from "@/components/model/FindingMarks";
import { ModelEditor, type EditorHandle } from "@/components/model/ModelEditor";
import { StatusLine } from "@/components/model/StatusLine";
import type { ProjectTab } from "@/hooks/use-project";
import { formatEdit } from "@/lib/eventline-app";
import { cn } from "@/lib/utils";
import "./model-panel.css";

interface Props extends Pick<React.ComponentProps<typeof ModelEditor>, "lit" | "litName" | "onCaret"> {
  p: ProjectTab;
  className?: string;
  /** The editor, for the drawing beside it (spec 078 FR-024). */
  editor?: React.RefObject<EditorHandle | null>;
  /** The model is drawn beside the text. */
  drawn?: boolean;
  /** The worst finding on each line that has one. */
  found?: React.ComponentProps<typeof FindingMarks>["found"];
  /** What stands under the status line. */
  children?: React.ReactNode;
}

/**
 * The Model: the editor, its status line with Format, and the button that adds or hides Architecture (spec 071 FR-021
 * to FR-024, spec 074 FR-018 to FR-053). It is the page alone while Architecture is off, and the workspace's Model tab while on.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render apart from the editor
 * - Cyclomatic Complexity (CC): 7, and 7 in format, measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e-productline covers each branch; target >= 70%
 * - CRAP Score: 7.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function ModelPanel({ p, className, editor: given, drawn, found, children, ...marks }: Props) {
  const statusId = useId();
  const own = useRef<EditorHandle>(null);
  const editor = given ?? own;
  const format = () => {
    const r = formatEdit(p.record.text, editor.current?.selection() ?? [0, 0]);
    if (r && "refused" in r) toast.error(r.refused, { duration: 10000 });
    else if (r) editor.current?.apply(r.edit);
  };
  return (
    <div className={cn("space-y-2", className)}>
      <ModelEditor
        key={p.serial}
        handle={editor}
        text={p.record.text}
        readOnly={p.readOnly}
        names={p.names}
        errorLine={p.status.kind === "error" ? p.status.line : undefined}
        describedBy={statusId}
        autoFocus={p.focus}
        onFocused={p.tookFocus}
        onType={p.type}
        onLeave={p.flush}
        {...marks}
      />
      {found && <FindingMarks key={`marks-${p.serial}`} found={found} />}
      <StatusLine id={statusId} status={p.status} drawn={drawn} readOnly={p.readOnly} onFormat={format} />
      {children}

      {!p.readOnly && !p.unreadable && (
        p.on ? (
          <Button variant="outline" className="mt-2 rounded-xl" onClick={p.hideArchitecture}>
            <EyeOff className="mr-1.5 h-4 w-4" />
            Hide Architecture
          </Button>
        ) : (
          <Button className="mt-2 rounded-xl" onClick={p.addArchitecture}>
            <Layers className="mr-1.5 h-4 w-4" />
            Add Architecture
          </Button>
        )
      )}
    </div>
  );
}
