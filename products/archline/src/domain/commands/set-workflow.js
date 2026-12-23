// SetWorkflow: a workflow is choreographed or orchestrated.
import { ok, fail } from '../result.js';
import { WORKFLOW_STYLES, workflowsFor } from '../flow.js';

export const WORKFLOW_SET = 'architecture-workflow-set';

export function decideSetWorkflow(state, command, meta) {
  if (!workflowsFor(state).some((f) => f.name === command.workflow)) return fail('workflow-unknown', `no workflow starts with ${command.workflow}`, { workflow: command.workflow });
  if (!WORKFLOW_STYLES.includes(command.style)) return fail('workflow-style-unknown', `unknown workflow style: ${command.style}`, { style: command.style });
  return ok([{ ...meta, name: WORKFLOW_SET, workflow: command.workflow, style: command.style }]);
}
