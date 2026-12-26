import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ruleHref, type DrawingEngine } from "@/lib/eventline-app";
import { countsIn, GLYPH, PROFILES, wordOf, type Finding, type Profile } from "@/lib/model/findings";

const FEW = 8;

interface Props {
  engine: DrawingEngine;
  /** Null before the first check. */
  findings: Finding[] | null;
  /** The text does not parse, so nothing is checked. */
  waits: boolean;
  profile: Profile;
  onProfile: (profile: Profile) => void;
  onPoint: (finding: Finding) => void;
}

function Row({ f, fix, onPoint }: { f: Finding; fix?: string; onPoint: Props["onPoint"] }) {
  return (
    <li data-severity={f.severity}>
      <span aria-hidden="true" className="mf-glyph">
        {GLYPH[f.severity]}
      </span>
      <div>
        <p>
          <span className="sr-only">{wordOf(f.severity)}: </span>
          {f.message}
          {f.accepted && ` (accepted: ${f.accepted.reason})`}
        </p>
        {fix && (
          <p>
            <b>How to fix it:</b> {fix}
          </p>
        )}
        <p className="mf-more">
          <span>{f.category}</span>
          {!!f.line && (
            <button type="button" aria-label={`Show line ${f.line} in the editor`} onClick={() => onPoint(f)}>
              line {f.line}
            </button>
          )}
          <a href={ruleHref(f.rule)} target="_blank" rel="noopener" aria-label={`Why ${f.rule} is checked, in a new tab`}>
            why
          </a>
        </p>
      </div>
    </li>
  );
}

/**
 * What the checks found, under the text: how many, and opened, each with how to fix it (spec 078 User Story 7).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(F) per render where F = findings, eight rows until all are asked for
 * - Cyclomatic Complexity (CC): 6 measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e findings.spec.ts reaches each branch; target >= 70%
 * - CRAP Score: 6.0 at full coverage; threshold <= 25
 * - Caching: the fix of each rule, on the engine
 */
export function Findings({ engine, findings: checked, waits, profile, onProfile, onPoint }: Props) {
  const [all, setAll] = useState(false);
  const findings = checked ?? [];
  const fixes = useMemo(() => new Map(engine.RULES.map((r) => [r.id, r.fix])), [engine]);
  return (
    <details className="mf text-xs" data-testid="findings">
      <summary>
        Checks: <span aria-live="polite">{waits ? "waiting for a model that parses." : checked && countsIn(checked)}</span>
      </summary>
      <div className="mf-body">
        <div role="group" aria-label="Which checks to run" className="mf-profiles">
          {PROFILES.map(({ id, name, about }) => (
            <Button key={id} variant={id === profile ? "default" : "outline"} size="sm" className="h-7 rounded-xl px-2 text-xs" aria-pressed={id === profile} title={about} onClick={() => onProfile(id)}>
              {name}
            </Button>
          ))}
        </div>
        {waits ? (
          <p>The checks run once the text parses. The line above says what stops it.</p>
        ) : (
          <>
            <ul aria-label="Checks on this model">
              {(all ? findings : findings.slice(0, FEW)).map((f, i) => (
                <Row key={i} f={f} fix={fixes.get(f.rule)} onPoint={onPoint} />
              ))}
            </ul>
            {findings.length > FEW && (
              <button type="button" className="mf-all" onClick={() => setAll(!all)}>
                {all ? "Show fewer" : `Show all ${findings.length}`}
              </button>
            )}
          </>
        )}
      </div>
    </details>
  );
}
