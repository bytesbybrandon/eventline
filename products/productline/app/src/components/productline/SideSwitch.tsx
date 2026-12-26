import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { ModelView } from "@/hooks/use-model-view";
import type { Side } from "@/lib/model/side";

const SIDES: { side: Side; name: string }[] = [
  { side: "model", name: "Model" },
  { side: "architecture", name: "Architecture" },
];
// Each side has its own switch, so the one that appears takes the focus from the one that was pressed.
let pressed = false;

/** Which side of the project is shown, while it has more than one (spec 078 D5, FR-033). */
export function SideSwitch({ v }: { v: ModelView }) {
  const shown = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // The workspace has two, one of them hidden.
    if (!pressed || !shown.current?.offsetParent) return;
    shown.current.focus();
    pressed = false;
  }, []);
  return (
    <div role="group" aria-label="Side of the project" className="flex items-center gap-1" data-testid="side-switch">
      {SIDES.map(({ side, name }) => (
        <Button
          key={side}
          ref={v.side === side ? shown : undefined}
          size="sm"
          variant={v.side === side ? "default" : "outline"}
          className="h-8 rounded-xl text-xs"
          aria-pressed={v.side === side}
          onClick={() => {
            pressed = v.side !== side;
            v.showSide(side);
          }}
        >
          {name}
        </Button>
      ))}
    </div>
  );
}
