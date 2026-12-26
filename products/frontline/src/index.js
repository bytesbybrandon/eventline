// Public entry for the CLI and the browser app: one pure function from model text to the report and the wireframe.
import { frontExtension, FRONT, RULE_IDS, RULES } from './front.js';
import { screensOf } from './screens.js';
import { coverage } from './coverage.js';
import { reportText, otherGaps } from './report.js';
import { wireframeHtml } from './html.js';

export { FRONT, frontExtension, RULES };

/**
 * Parses text with the injected parse, checks it once with the injected check and the front extension, and returns
 * the screens, the coverage items, the other gaps, check()'s other findings, the printed report and the HTML page. Lets parse's error through.
 */
export function frontline(text, { parse, check, file = 'model.dsl', out = null }) {
  const model = parse(text);
  let overlay = { namespace: 'front', elements: {}, statements: [] };
  const all = check(model, { extensions: [frontExtension((o) => { overlay = o; }, { file })] });
  const findings = all.filter((f) => !(f.namespace === 'front' && RULE_IDS.includes(f.rule)));
  const { screens, noScreen } = screensOf(model, overlay, text);
  const items = coverage(model, overlay, { file, text });
  const gaps = otherGaps(model, screens, overlay);
  const report = reportText({ file, out, screens, gaps, items, findings, text });
  return { model, overlay, screens, noScreen, coverage: items, otherGaps: gaps, findings, report, html: wireframeHtml({ file, text, model, screens, noScreen, gaps, items, findings }) };
}
export { countsOf, screenRows, findingRows, flowRows, checkRows, tally, isError, shown } from './rows.js';
export { flowsOf } from './flows.js';
