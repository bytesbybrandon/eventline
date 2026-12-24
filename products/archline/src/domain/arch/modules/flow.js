// arch.flow: how workflows across services run, which command takes back a step, and where messages go that keep failing.
// The workflows themselves come from the model's policies (domain/flow.js).
import { WORKFLOW_STYLES, workflowsOf } from '../../flow.js';
import { MAX_ATTEMPTS } from '../../failure.js';
import { isQueued } from '../../load.js';
import { isName } from '../lexer.js';
import { toGrouping } from '../groupings.js';
import { repeated } from './deploy.js';

/**
 * Whether two names match, ignoring case.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

/**
 * The workflows of the imported model under this text; none without a model or in a monolith.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(workflowsOf), at least O(K · L) where K = linked commands, L = links; its undo search walks every path
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
function workflowsIn({ own, required, services, commands, reactions }) {
  const topology = required.style.style?.topology ?? 'monolith';
  if (topology === 'monolith' || !services || !commands || !reactions) return [];
  return workflowsOf({ services, commands, reactions }, [...required.style.groups, ...required.deploy.units].map(toGrouping), own.undos);
}

export default {
  name: 'flow',
  requires: ['style', 'deploy', 'data', 'ops'],
  /**
   * The empty state of the flow module.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop < 50 ms at 10x)
   * - Complexity: O(1)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 1.0 measured; threshold <= 10
   * - Caching: none
   */
  init: () => ({ workflows: [], undos: [], deadLetter: null }),
  statements: {
    /**
     * Reads a workflow line: how the workflow a command starts is run.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(1)
     * - Cyclomatic Complexity (CC): 6 measured; target <= 8
     * - Branch Coverage: 50% measured; target >= 90%, below target
     * - CRAP Score: 10.5 measured; threshold <= 10, over threshold
     * - Caching: none
     */
    workflow(st, ctx) {
      const [name, style, ...rest] = st.args;
      if (!isName(name) || !WORKFLOW_STYLES.includes(style?.v) || rest.length || st.block) return ctx.fail(`workflow needs the command that starts it and how it runs (${WORKFLOW_STYLES.join(' or ')}), such as workflow placeOrder orchestrated`);
      return ctx.own.workflows.push({ name: name.v, style: style.v, line: st.line, endLine: st.endLine });
    },
    /**
     * Reads an undo line: the command that takes back a step, or none.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(1)
     * - Cyclomatic Complexity (CC): 13 measured; target <= 8, over target
     * - Branch Coverage: 75% measured; target >= 90%, below target
     * - CRAP Score: 15.6 measured; threshold <= 10, over threshold
     * - Caching: none
     */
    undo(st, ctx) {
      const [command, how, by, ...rest] = st.args;
      const none = how?.v === 'none' && !by;
      if (!isName(command) || !(none || (how?.v === 'with' && isName(by))) || rest.length || st.block) return ctx.fail('undo needs a command and what takes it back, such as undo reserveStock with releaseStock. Write undo reserveStock none when it is meant to stand');
      if (!none && same(command.v, by.v)) return ctx.fail(`${command.v} can't undo itself`);
      return ctx.own.undos.push({ command: command.v, by: none ? null : by.v, line: st.line, endLine: st.endLine });
    },
    /**
     * Reads a dead-letter line: after how many tries a message is set aside, from 1 to the maximum.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(1)
     * - Cyclomatic Complexity (CC): 11 measured; target <= 8, over target
     * - Branch Coverage: 100% measured; target >= 90%
     * - CRAP Score: 11.0 measured; threshold <= 10, over threshold
     * - Caching: none
     */
    'dead-letter': (st, ctx) => {
      const prev = ctx.own.deadLetter;
      if (prev) return ctx.fail(`dead-letter is already set on line ${prev.line}`);
      const [word, count, ...rest] = st.args;
      const after = /^\d+$/.test(count?.v ?? '') ? Number(count.v) : 0;
      if (word?.v !== 'after' || after < 1 || after > MAX_ATTEMPTS || rest.length || st.block) return ctx.fail(`dead-letter takes the number of tries, from 1 to ${MAX_ATTEMPTS}: dead-letter after 5`);
      ctx.own.deadLetter = { after, line: st.line, endLine: st.endLine };
      return undefined;
    },
  },
  checks: [
    /**
     * A second workflow or undo line for one name.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(w + u) where w, u = workflow and undo lines
     * - Cyclomatic Complexity (CC): 1 measured; target <= 8
     * - Branch Coverage: 100% measured; target >= 90%
     * - CRAP Score: 1.0 measured; threshold <= 10
     * - Caching: none
     */
    ({ own }) => [
      ...repeated(own.workflows, (w) => w.name.toLowerCase(), (w, p) => `${w.name} already has a workflow line on line ${p.line}`),
      ...repeated(own.undos, (u) => u.command.toLowerCase(), (u, p) => `${u.command} already has an undo line on line ${p.line}`),
    ],
  ],
  rules: [
    {
      id: 'unknown-reference',
      /**
       * Reports workflow and undo lines that name no command of the imported model.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O((W + D) · C) where W = workflow lines, D = undo lines, C = commands
       * - Cyclomatic Complexity (CC): 2 measured, its callbacks at most 2; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 2.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, commands }) => {
        if (!commands) return [];
        const missing = (name) => name && !commands.some((c) => same(c.name, name));
        return [...own.workflows.map((w) => [w, w.name]), ...own.undos.flatMap((u) => [[u, u.command], [u, u.by]])]
          .filter(([, name]) => missing(name))
          .map(([at, name]) => ({ at, message: `${name} is not a command of the imported model, so this line isn't used` }));
      },
    },
    {
      id: 'workflow-ignored',
      /**
       * Reports workflow lines whose command starts no chain of commands across services.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(workflowsOf + W · (C + F)) where W = workflow lines, C = commands, F = workflows found
       * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 3; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: (view) => {
        const flows = workflowsIn(view);
        return view.own.workflows
          .filter((w) => view.commands?.some((c) => same(c.name, w.name)) && !flows.some((f) => same(f.name, w.name)))
          .map((w) => ({ at: w, message: `${w.name} doesn't start a chain of commands across services here, so this line isn't used` }));
      },
    },
    {
      id: 'undo-missing',
      /**
       * Reports workflows with steps that need an undo and have none.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(workflowsOf + F · (s + W)) where F = workflows found, s = steps in each, W = workflow lines
       * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 3; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: (view) => workflowsIn(view).flatMap((f) => {
        const open = f.steps.filter((s) => s.needsUndo && !s.undo).map((s) => s.command);
        if (!open.length) return [];
        return [{
          at: view.own.workflows.find((w) => same(w.name, f.name)) ?? null,
          message: `The workflow ${f.steps.map((s) => s.command).join(' → ')} crosses services, and nothing takes back ${open.join(' or ')} when a later step fails. Add undo ${open[0]} with <command>, or undo ${open[0]} none if it should stand`,
        }];
      }),
    },
    {
      id: 'dead-letter-missing',
      /**
       * Reports queued commands when no dead-letter line says where failing messages go.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(n) where n = ops lines
       * - Cyclomatic Complexity (CC): 3 measured, its callbacks at most 2; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 3.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, required }) => {
        const queued = required.ops.lines.filter((l) => l.scale && isQueued(l));
        return own.deadLetter || !queued.length ? [] : [{ at: queued[0], message: `${queued.map((l) => l.name).join(', ')} can wait in a queue, and nothing says where a message goes that keeps failing. Add dead-letter after 5` }];
      },
    },
  ],
  /**
   * Writes the workflow styles, undos and dead-letter setting into the resolved fields.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop < 50 ms at 10x)
   * - Complexity: O(W + D) where W = workflow lines, D = undo lines
   * - Cyclomatic Complexity (CC): 3 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 3.0 measured; threshold <= 10
   * - Caching: none
   */
  resolve(own, fields) {
    for (const w of own.workflows) fields.workflows[w.name.toLowerCase()] = w.style;
    fields.undos = own.undos.map(({ command, by }) => ({ command, by }));
    fields.deadLetter = own.deadLetter && { after: own.deadLetter.after };
  },
};
