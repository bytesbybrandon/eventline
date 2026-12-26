import { useEffect } from "react";
import { Link } from "react-router-dom";
import { MarkIcon } from "@/components/frontline/MarkIcon";
import { Example, Prose, Shell } from "@/components/frontline/docs/Example";
import toolLibrary from "@/examples/frontline/tool-library.dsl?raw";
import { runFrontline, type Shown } from "@/lib/frontline";
import { checksOf, FIRST } from "@/lib/frontline-docs";
import "@/styles/frontline-docs.css";

// frontline's docs (spec 077). Rule text, findings, model lines and CLI output come from the engine and the CLI; only the prose is typed here.

const REPO = "https://github.com/bytesbybrandon/productline/blob/main/products/";
const README = `${REPO}frontline/README.md`;
const MODEL = `${REPO}productline/app/src/examples/frontline/tool-library.dsl`;
const base = runFrontline(toolLibrary) as Shown; // the example parses: test/frontline-docs.test.js
const CHECKS = checksOf(toolLibrary, base);
const [SUGGESTED] = base.copy.filter((c) => c.trigger.includes(CHECKS[0].name));

const Contents = () => (
  <nav className="side" aria-label="On this page">
    <h2>On this page</h2>
    <ul>
      <li><a href="#first-screens">Your first screens</a></li>
      <li>
        <a href="#checks">Coverage checks</a>
        <ul>{CHECKS.map((c) => <li key={c.id}><a href={`#${c.id}`}>{c.title}</a></li>)}</ul>
      </li>
      <li><a href="#suggested">Suggested screens</a></li>
      <li><a href="#cli">Command line</a></li>
    </ul>
  </nav>
);

const Checks = () => (
  <>
    <h2 id="checks">Coverage checks</h2>
    <p>Find the check frontline reported, write the line it asks for, and run frontline again. The gap is gone when the check stops reporting it.</p>
    <p>The examples come from the <a href={MODEL}>tool library</a>, a model written for frontline that leaves one gap for each check.</p>
    <table className="sum">
      <caption className="sr">The five checks</caption>
      <thead><tr><th scope="col">Check</th><th scope="col">Gap in the tool library</th></tr></thead>
      <tbody>{CHECKS.map((c) => <tr key={c.id}><th scope="row"><a href={`#${c.id}`}>{c.title}</a></th><td><code>{c.name}</code>, line {c.gap.line}</td></tr>)}</tbody>
    </table>
    {CHECKS.map((c) => (
      <section key={c.id} aria-labelledby={c.id}>
        <h3 id={c.id}>{c.title}</h3>
        <p><strong>{c.fix}</strong> {c.why}</p>
        <Example check={c} />
        <p><Prose text={c.note} /></p>
      </section>
    ))}
  </>
);

/**
 * The docs page: four sections, each leading with what to do.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(r) per render where r = rules
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its effect 2; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 25
 * - Caching: the example model's engine run, for the page's life
 */
const FrontlineDocs = () => {
  useEffect(() => {
    document.title = "frontline docs";
    document.getElementById(location.hash.slice(1))?.scrollIntoView(); // the page loads after the browser looked for the anchor
    return () => scrollTo(0, 0);
  }, []);
  return (
    <div className="docs">
      <a className="skip" href="#content">Skip to content</a>
      <header className="head">
        <Link className="mark" to="/"><MarkIcon />frontline</Link>
        <span>Docs</span>
        <Link className="btn btn--ink" to="/app/">Open the app</Link>
      </header>
      <div className="docs__page">
        <Contents />
        <main id="content" tabIndex={-1}>
          <h1>frontline docs</h1>
          <p className="lede">Give frontline an eventline model. It draws the screens the model states and lists what the model leaves out.</p>

          <h2 id="first-screens">Your first screens</h2>
          <p>Open your <code>.dsl</code> file in <Link to="/app/">the app</Link>, or paste its text. The screens and the list of gaps change as you type. Choose Full design to see the screens as people would, in your own look when you open a tokens file. The app keeps your models in this browser only, so press Download to get a file.</p>
          <p>Or run frontline on a file. The first command counts what it found, the second lists every gap with its line, and the third writes a page you can open in any browser.</p>
          <Shell label="Commands to run frontline on a file">{FIRST.join("\n")}</Shell>
          <p>No model yet? Press New model in the app for a small one to change, open <Link to="/app/?model=tool-library">the example</Link>, or start with <a href={__EVENTLINE_BASE__}>eventline</a>.</p>

          <Checks />

          <h2 id="suggested">Suggested screens</h2>
          <p>Copy the line frontline suggests into your model, under the command or read model it names. The suggestion then becomes a screen of its own.</p>
          <p>In the tool library no screen offers <code>{CHECKS[0].name}</code>, so <code>frontline-axi screens</code> suggests <code>{SUGGESTED.screen}</code>:</p>
          <ol className="src"><li className="is-ok"><code className="tx">{SUGGESTED.trigger}</code></li></ol>
          <p>To put it on a screen you already have, write that screen's name instead.</p>
          <p>Or let the app write the line: each gap has a button for it, and Undo beside it. The app writes only into the text on the page, so copy that text back to your file. The command line never changes your file.</p>

          <h2 id="cli">Command line</h2>
          <p>Run <code>frontline-axi help</code> to see every command, and <code>frontline-axi help draw</code> for the flags of one. This is what it prints in version {__FRONTLINE_VERSION__}:</p>
          <Shell label="What frontline-axi help prints">{__FRONTLINE_HELP__}</Shell>
          <p>The README lists <a href={`${README}#exit-codes`}>the exit codes</a> and <a href={`${README}#what-it-draws`}>how each part of a model is drawn</a>.</p>
        </main>
      </div>
      <footer className="foot"><p><Link to="/">frontline</Link> <Link to="/app/">App</Link> <a href={__EVENTLINE_BASE__}>eventline</a></p></footer>
    </div>
  );
};

export default FrontlineDocs;
