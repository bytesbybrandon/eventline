import { useId } from "react";
import { FilePlus2, Layers, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectTab } from "@/hooks/use-project";
import { cn } from "@/lib/utils";

/**
 * The Model: the saved projects, the project's name and its text box, and the button that adds or hides Architecture
 * (spec 071 FR-021 to FR-024). It is the page alone while Architecture is off, and the workspace's Model tab while on.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(P) per render where P = saved projects
 * - Cyclomatic Complexity (CC): 7 counted by hand (1, the read-only, unreadable and on branches and the list's current mark); target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e-productline covers each branch; target >= 70%
 * - CRAP Score: 7.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function ModelPanel({ p, className }: { p: ProjectTab; className?: string }) {
  const id = useId();
  const current = p.saved ? p.record.id : null;
  return (
    <div className={cn("space-y-4", className)}>
      <nav aria-label="Projects" className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Projects</h2>
          <Button variant="outline" size="sm" className="h-8 rounded-xl text-xs" onClick={p.newProject}>
            <FilePlus2 className="mr-1.5 h-3.5 w-3.5" />
            New project
          </Button>
        </div>
        {p.projects.length > 0 && (
          <ul className="max-h-40 space-y-1 overflow-y-auto" data-testid="project-list">
            {p.projects.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  aria-current={m.id === current ? "true" : undefined}
                  className={cn(
                    "w-full truncate rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted",
                    m.id === current && "bg-accent font-medium text-accent-foreground",
                  )}
                  onClick={() => m.id !== current && p.pick(m.id)}
                >
                  {m.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>

      <div className="space-y-2">
        <Label htmlFor={`${id}-model`} className="font-mono text-sm font-semibold" data-testid="project-name">
          {p.record.name}
        </Label>
        <Textarea
          id={`${id}-model`}
          aria-label="Model"
          data-testid="model-text"
          value={p.record.text}
          readOnly={p.readOnly}
          spellCheck={false}
          placeholder="Type or paste an eventline model."
          className="min-h-80 rounded-xl font-mono text-xs leading-relaxed"
          onChange={(e) => p.type(e.target.value)}
          onBlur={p.flush}
        />
      </div>

      {!p.readOnly && !p.unreadable && (
        p.on ? (
          <Button variant="outline" className="rounded-xl" onClick={p.hideArchitecture}>
            <EyeOff className="mr-1.5 h-4 w-4" />
            Hide Architecture
          </Button>
        ) : (
          <Button className="rounded-xl" onClick={p.addArchitecture}>
            <Layers className="mr-1.5 h-4 w-4" />
            Add Architecture
          </Button>
        )
      )}
    </div>
  );
}
