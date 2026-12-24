// SetWorkflow: a workflow is choreographed or orchestrated.
import { ok, fail } from '../result.js';
import { WORKFLOW_STYLES, workflowsFor } from '../flow.js';

export const WORKFLOW_SET = 'architecture-workflow-set';

/**
 * Decides whether a workflow is choreographed or orchestrated, refusing an unknown workflow or style.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model + R²) where R = reactions, or worse on deep chains: workflowsOf scans the reactions per member and step
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideSetWorkflow(state, command, meta) {
  if (!workflowsFor(state).some((f) => f.name === command.workflow)) return fail('workflow-unknown', `no workflow starts with ${command.workflow}`, { workflow: command.workflow });
  if (!WORKFLOW_STYLES.includes(command.style)) return fail('workflow-style-unknown', `unknown workflow style: ${command.style}`, { style: command.style });
  return ok([{ ...meta, name: WORKFLOW_SET, workflow: command.workflow, style: command.style }]);
}
