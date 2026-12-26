import { useEffect, useState } from "react";

const hasFiles = (e: DragEvent) => e.dataTransfer!.types.includes("Files");

/**
 * Files dropped anywhere on the page (spec 082 FR-003), and what a drop does while they are over it. Dragged text is left to the editor.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per move
 * - Cyclomatic Complexity (CC): 2 measured by ESLint's complexity rule, its handlers at most 3; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 3.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function DropFile({ onFiles }: { onFiles: (files: File[]) => void }) {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const move = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setOver(true);
    };
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setOver(false); };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setOver(false);
      onFiles([...e.dataTransfer!.files]);
    };
    addEventListener("dragover", move);
    addEventListener("dragleave", leave);
    addEventListener("drop", drop);
    return () => {
      removeEventListener("dragover", move);
      removeEventListener("dragleave", leave);
      removeEventListener("drop", drop);
    };
  }, [onFiles]);
  return over ? <div className="dropping">Drop a .dsl file to open it as a new model, or a tokens .json file to draw this one in its look</div> : null;
}
