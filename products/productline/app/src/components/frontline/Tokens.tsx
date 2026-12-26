import { useRef } from "react";
import { flushSync } from "react-dom";
import { download } from "@/hooks/use-models";
import type { Look } from "@/hooks/use-look";
import { useMenu } from "@/hooks/use-menu";
import { STARTER, many, setBy, type Tokens as Read } from "@/lib/frontline-design";
import { fileName, type Models } from "@/lib/frontline-models";
import type { Level } from "@/lib/frontline-view";
import { Pick } from "@/components/frontline/Pick";

// The look of the full design (spec 083): the mock's switch and Identity in the top bar, and the model's tokens file.

/**
 * What a tokens file sets: how many of the names, those frontline does not know, that fonts are not loaded, and each colour the contrast rule
 * changed (FR-009).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(t) per render where t = the file's unknown names
 * - Cyclomatic Complexity (CC): 6 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 6.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function Sets({ read }: { read: Read }) {
  if (!read.ok) return <p>This version of frontline can't use the model's tokens.json, so the design has the plain theme: {read.problems[0].message}</p>;
  const set = read.rows.filter((r) => r.from === "file");
  const { count, names } = read.unused;
  return (
    <>
      <p>{setBy(read)}</p>
      <ul>
        {read.contrast.filter((c) => c.changed).map((c) => <li key={c.text + c.on}>{c.text} on {c.on} has a contrast of {c.contrast} to 1, under the 4.5 that text needs, so it is drawn in {c.drawn}.</li>)}
        {count > 0 && <li>frontline has no use for {many(count, "token")} in the file{names.length > 0 && `, among them ${names.slice(0, 10).join(", ")}${names.length > 10 ? " and more" : ""}`}.</li>}
        {set.some((r) => r.kind === "fontFamily") && <li>A font shows only where it is installed.</li>}
        <li>Set by the file: {set.map((r) => r.name).join(", ")}. The other names keep the plain theme's values.</li>
      </ul>
    </>
  );
}

/**
 * The model's tokens file: what it sets, and the ways to open, download and remove one (FR-007 to FR-010).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render, plus what the file sets while open
 * - Cyclomatic Complexity (CC): 6 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 6.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function TokensMenu({ models, look, onFiles }: { models: Models; look: Look; onFiles: (files: File[]) => void }) {
  const { on, setOn, root, button, close } = useMenu();
  const file = useRef<HTMLInputElement>(null);
  const { tokens, name } = models.view;
  const remove = () => {
    flushSync(() => { setOn(false); models.setTokens(null); });
    document.getElementById("undo-tokens")?.focus();
  };
  return (
    <div className="models" ref={root}>
      <button type="button" ref={button} className="btn" id="tokens-button" aria-expanded={on} aria-controls="tokens-menu" onClick={() => setOn(!on)}>Tokens file <span aria-hidden="true">&nbsp;▾</span></button>
      <input
        ref={file}
        type="file"
        accept=".json"
        hidden
        onChange={(e) => {
          const files = [...e.target.files!];
          e.target.value = ""; // so the same file can be opened again
          onFiles(files);
        }}
      />
      {on && (
        <div className="menu" id="tokens-menu" role="group" aria-label="Tokens file">
          <div className="menu__acts">
            <button type="button" className="btn btn--ink" onClick={() => { close(); file.current!.click(); }}>{tokens === null ? "Open a tokens file" : "Open another"}</button>
            {tokens === null
              ? <button type="button" className="btn" onClick={() => download("tokens.json", STARTER)}>Download a starter</button>
              : <button type="button" className="btn" onClick={() => download(fileName(name, "tokens.json"), tokens)}>Download</button>}
            {tokens !== null && <button type="button" className="btn" onClick={remove}>Remove</button>}
          </div>
          {look.read ? <Sets read={look.read} /> : <p>This is frontline's plain theme. Open a tokens .json file, or drop one anywhere on the page, to see the design in your own colors and shapes.</p>}
        </div>
      )}
    </div>
  );
}

/** The top bar's switch between the wireframe and the full design, and in the design whose look it has. */
export function LevelPick({ level, look, models, onLevel, onFiles }: { level: Level; look: Look; models: Models; onLevel: (l: Level) => void; onFiles: (files: File[]) => void }) {
  return (
    <>
      <Pick legend="Level of detail" name="level" values={[["wire", "Wireframe"], ["design", "Full design"]]} value={level} onPick={(l) => onLevel(l as Level)} />
      {level === "design" && (
        <>
        <label className="identity">
          Identity
          <select value={look.theme ? "tokens" : "plain"} onChange={(e) => look.setPlain(e.target.value === "plain")}>
            {look.read?.ok && <option value="tokens">tokens.json</option>}
            <option value="plain">Plain default</option>
          </select>
        </label>
        <TokensMenu models={models} look={look} onFiles={onFiles} />
        </>
      )}
    </>
  );
}

/** What the notice says of a tokens file: refused with each problem, not kept by the browser, or removed with Undo (FR-008, FR-010). */
export function TokensNotice({ models }: { models: Models }) {
  const { wrong, tokensKept, tokensGone } = models.view;
  const undo = () => {
    flushSync(models.undoTokens);
    document.getElementById("tokens-button")?.focus();
  };
  return (
    <>
      {wrong && (
        <>
          <p>{wrong.file} was not opened, and nothing has changed. <button type="button" className="btn" onClick={models.closeWrong}>Close</button></p>
          <ul tabIndex={0} aria-label={`What is wrong in ${wrong.file}`}>{wrong.problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </>
      )}
      {!tokensKept && <p>This browser could not keep the tokens file, so it is gone when the page closes.</p>}
      {tokensGone && <p>Removed tokens.json. <button type="button" className="btn" id="undo-tokens" onClick={undo}>Undo</button></p>}
    </>
  );
}
