import { MOST, type Models } from "@/lib/frontline-models";

const SAYS: Record<string, string> = {
  failed: "This browser could not keep this model. Download it so that it is not lost.",
  conflict: "Another tab changed this model too. Neither text is lost until you choose.",
  deleted: "Another tab deleted this model. Your text is still here.",
};

/**
 * What the page says about keeping the open model: a text at risk and the ways out, one too large to draw, a model just deleted with Undo, or what a file or an
 * address did (spec 082 FR-010, FR-012).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 9 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 9.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function ModelNotice({ models, children, onDownload, onRestore }: { models: Models; children: React.ReactNode; onDownload: () => void; onRestore: () => void }) {
  const { status, gone, said, text } = models.view;
  return (
    <div className="kept" role="status">
      {SAYS[status] && (
        <p>
          {SAYS[status]}
          {status === "conflict" && <button type="button" className="btn" onClick={models.keepMine}>Keep mine</button>}
          {status === "conflict" && <button type="button" className="btn" onClick={models.loadTheirs}>Load the other</button>}
          {status === "deleted" && <button type="button" className="btn" onClick={models.saveAsNew}>Save as a new model</button>}
          <button type="button" className="btn" onClick={onDownload}>Download</button>
        </p>
      )}
      {text.length > MOST && !SAYS[status] && (
        <p>This model is larger than 400 kB, so it is not drawn. Your text stays as it is. <button type="button" className="btn" onClick={onDownload}>Download</button></p>
      )}
      {said && <p>{said}</p>}
      {gone !== null && <p>Deleted {gone}. <button type="button" className="btn" id="undo-delete" onClick={onRestore}>Undo</button></p>}
      {children}
    </div>
  );
}
