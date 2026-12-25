import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DRAWER_MAX, DRAWER_MIN, useDrawerWidth } from "@/hooks/use-drawer-width";
import { cn } from "@/lib/utils";

interface Props {
  side: "left" | "right";
  label: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

const STEP = 2;
const remInPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

export function SideDrawer({ side, label, open, onClose, children }: Props) {
  const { width, change, save } = useDrawerWidth(side);
  const drag = useRef<{ x: number; width: number } | null>(null);
  // Dragging toward the diagram widens the drawer.
  const toward = side === "left" ? 1 : -1;

  if (!open) return null;

  const dragged = (e: PointerEvent) => drag.current!.width + (toward * (e.clientX - drag.current!.x)) / remInPx();
  const set = (rem: number) => {
    change(rem);
    save(rem);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const keys: Record<string, number> = {
      ArrowLeft: width - toward * STEP,
      ArrowRight: width + toward * STEP,
      Home: DRAWER_MIN,
      End: DRAWER_MAX,
    };
    if (!(e.key in keys)) return;
    e.preventDefault();
    set(keys[e.key]);
  };

  return (
    <aside
      aria-label={label}
      style={{ "--drawer-width": `${width}rem` } as CSSProperties}
      className={cn(
        "absolute inset-y-0 z-20 flex w-drawer-overlay flex-col bg-background shadow-2xl shadow-primary/10 animate-in duration-200 lg:relative lg:z-auto lg:w-[min(var(--drawer-width),50vw)] lg:shrink-0 lg:shadow-none",
        side === "left" ? "left-0 border-r slide-in-from-left-4" : "right-0 border-l slide-in-from-right-4",
      )}
    >
      <Button
        variant="ghost"
        size="icon"
        onClick={onClose}
        aria-label={`Close ${label}`}
        className="absolute right-2 top-2 z-10 h-8 w-8 rounded-lg lg:hidden"
      >
        <X className="h-4 w-4" />
      </Button>
      {children}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${label}`}
        aria-valuenow={width}
        aria-valuemin={DRAWER_MIN}
        aria-valuemax={DRAWER_MAX}
        tabIndex={0}
        title="Drag to resize. Double-click for the default width."
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, width };
        }}
        onPointerMove={(e) => drag.current && change(dragged(e))}
        onPointerUp={(e) => {
          if (!drag.current) return;
          save(dragged(e));
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onDoubleClick={() => set(DRAWER_MIN)}
        onKeyDown={onKeyDown}
        className={cn(
          "group absolute inset-y-0 z-30 hidden w-3 cursor-col-resize touch-none items-center justify-center focus-visible:outline-none lg:flex",
          side === "left" ? "-right-1.5" : "-left-1.5",
        )}
        data-testid={`${side}-drawer-resize`}
      >
        <span className="h-10 w-1 rounded-full bg-border transition-colors group-hover:bg-primary group-focus-visible:bg-primary group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2" />
      </div>
    </aside>
  );
}
