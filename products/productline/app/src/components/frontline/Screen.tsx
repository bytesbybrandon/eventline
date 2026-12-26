import { idOf, inputFor, leftoversOf } from "@/lib/frontline-view";
import type { CommandPart, CoverageItem, Input, Part, Screen as EngineScreen, ViewPart } from "@/lib/frontline";

// One screen at the mock's wireframe level (gen.css .gen--wire), drawn from the engine's screen data (spec 075 FR-010).
// The model holds no example data, so values are gray bars and lists two rows of them, never invented rows.

// data-said: what the chosen state changed, for the board to scroll to.
const Film = ({ text, said }: { text: string; said?: boolean }) => (
  <p className="f-film" data-said={said || undefined}>
    <span>{text}</span>
  </p>
);
const Bar = ({ of }: { of: string }) => <span className="g-bar" style={{ width: `${Math.min(of.length, 16)}ch` }} />;
const Typed = ({ name, type }: { name: string; type: string | null }) => (
  <>
    {name}
    <i>: {type ?? "type not stated"}</i>
  </>
);

const Field = ({ x }: { x: Input }) => {
  const kind = inputFor(x.type);
  const name = <span><Typed name={x.name} type={x.type} /></span>;
  return kind.type === "checkbox" ? <label className="g-check"><input type="checkbox" />{name}</label> : <label className="g-field">{name}<input {...kind} autoComplete="off" /></label>;
};

/**
 * A command as a form: its inputs, its button, the chosen refusal's message or red film, and its gaps.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(i + g) per render where i, g = inputs and gaps
 * - Cyclomatic Complexity (CC): 5 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 5.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function Form({ p, state, onPress }: { p: CommandPart; state: string; onPress?: (p: Part) => void }) {
  const refused = p.refusals.find((r) => state === `reject:${r.code}`);
  return (
    <form className="g-form" noValidate onSubmit={(e) => { e.preventDefault(); onPress?.(p); }}>
      <h3>{p.name}</h3>
      {p.label && <p className="g-note">{p.label}</p>}
      {p.keyedBy.map((k) => (
        <p className="g-note" key={k}>
          {k}: from the screen
        </p>
      ))}
      {p.inputs.map((x) => <Field key={x.name} x={x} />)}
      {refused && (refused.message === null ? <Film text={`${refused.code} has no message`} said /> : <p className="g-error" role="alert" data-said><b>{refused.code}</b> {refused.message}</p>)}
      <button type="submit" className="g-btn">
        {p.name}
      </button>
      {p.success && <Film text={p.success.text} />}
    </form>
  );
}

/**
 * A read model: a table for a list or page, with its empty or catching-up state, else a detail of its fields.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(f) per render where f = fields
 * - Cyclomatic Complexity (CC): 7 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 7.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function View({ p, state }: { p: ViewPart; state: string }) {
  if (p.returns !== "list" && p.returns !== "page") {
    return (
      <>
        <h3>{p.name}</h3>
        <dl className="g-detail">
          {p.fields.map((f) => (
            <div key={f.name}>
              <dt><Typed name={f.name} type={f.type} /></dt>
              <dd><Bar of={f.name} /></dd>
            </div>
          ))}
        </dl>
      </>
    );
  }
  const empty = state === `empty:${p.name}`;
  return (
    <>
      <div className="g-head"><h3>{p.name}</h3></div>
      {state === `lag:${p.name}` && <p className="g-lag" data-said>@update(async): not caught up yet</p>}
      {empty && (p.empty === null ? <Film text={`${p.name} has no empty state`} said /> : <p className="g-empty" data-said>{p.empty}</p>)}
      {!empty && <Table p={p} />}
    </>
  );
}

const Table = ({ p }: { p: ViewPart }) => (
  <table className="g-table">
    <thead>
      <tr>{p.fields.map((f) => <th scope="col" key={f.name}><Typed name={f.name} type={f.type} /></th>)}</tr>
    </thead>
    <tbody>
      {[1, 2].map((row) => (
        <tr className="g-placeholder" key={row}>{p.fields.map((f) => <td key={f.name}><Bar of={f.name} /></td>)}</tr>
      ))}
    </tbody>
    {p.returns === "page" && <caption className="g-note">previous page · next page</caption>}
  </table>
);

interface BoxProps { p: Part; state: string; pending: boolean; coverage?: CoverageItem[]; onPress?: (p: Part) => void }
export const PartBox = ({ p, state, pending, coverage = [], onPress }: BoxProps) => (
  <section className={`g-part g-part--${p.kind === "command" ? "form" : p.returns ?? "one"}${pending ? " is-pending" : ""}`} data-line={p.line}>
    {pending && <p className="f-tag">Suggested, not in the model</p>}
    {p.kind === "command" ? <Form p={p} state={state} onPress={onPress} /> : <View p={p} state={state} />}
    {p.gaps.map((g) => <Film key={g.text} text={g.text} />)}
    {leftoversOf(coverage, p).map((code) => <Film key={code} text={`${code} is not in the model`} />)}
  </section>
);

/**
 * One screen: the nav of the screens its people use, its title, its parts and its own gaps.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(s + p) per render where s, p = screens and parts
 * - Cyclomatic Complexity (CC): 3 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 3.0 at full coverage; threshold <= 25
 * - Caching: none
 */
interface Props extends Pick<BoxProps, "state" | "coverage" | "onPress"> { screen: EngineScreen; all: EngineScreen[]; system: string | null; onGo: (name: string) => void }
export function Screen({ screen, all, system, state, coverage, onGo, onPress }: Props) {
  const who = screen.actors.map((a) => a.name);
  const nav = all.filter((s) => s === screen || s.actors.some((a) => who.includes(a.name)));
  return (
    <div className="gen gen--wire">
      <div className="g-nav">
        <b>{system ?? "model"}</b>
        <span className="g-links">
          {nav.map((s) => (
            <button type="button" key={idOf(all, s)} aria-current={s === screen ? "true" : undefined} onClick={() => onGo(idOf(all, s))}>{s.name}</button>
          ))}
        </span>
        <span className="g-who">{who.join(", ") || "who reads it not stated"}</span>
      </div>
      <div className="g-body g-body--stack">
        <h2 className="g-title">{screen.name}</h2>
        {screen.parts.map((p) => <PartBox key={`${p.kind}:${p.name}:${p.label}`} p={p} state={state} pending={!screen.stated} coverage={coverage} onPress={onPress} />)}
        {screen.gaps.map((g) => <Film key={g.text} text={g.text} />)}
      </div>
    </div>
  );
}
