import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useMode } from "@/hooks/use-mode";

const ICON = { light: Sun, dark: Moon };

/** The switch between the page's dark and light mode, in the top bar of both sides (spec 078 FR-066). project-bar.css hides it where the bar has no room. */
export function ModeButton() {
  const { other, switchMode } = useMode();
  const Icon = ICON[other];
  const name = `Switch to ${other} mode`;
  return (
    <Button variant="ghost" size="icon" className="mode-button h-9 w-9 shrink-0 rounded-xl" aria-label={name} title={name} onClick={switchMode}>
      <Icon className="h-4 w-4" aria-hidden="true" />
    </Button>
  );
}

/** The same switch in the projects menu, shown only where the bar has no room for the button. */
export function ModeItem() {
  const { other, switchMode } = useMode();
  const Icon = ICON[other];
  return (
    <DropdownMenuItem onSelect={switchMode} className="mode-item rounded-lg">
      <Icon className="mr-2 h-4 w-4" aria-hidden="true" /> Switch to {other} mode
    </DropdownMenuItem>
  );
}
