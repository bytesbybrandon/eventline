'use strict';

/* The example extension: small, but it uses every part of the contract, so the kernel's tests and eventline's (#157 to #160) can load it.
 *   @example.owner(team-a) on a command or a read model
 *   extension example { owner #post-tweet team-a \n note anything }   and the same lines in a .example sidecar
 */
const { defineExtension, ids } = require('./index.js');

const team = (raw, ctx, line) => {
  const t = String(raw === null || raw === undefined ? '' : raw).trim();
  if (ids.isId(t)) return { team: t };
  ctx.report({ message: `"${t}" is not a team; use lowercase letters, digits and -`, line });
  return undefined;
};

/* One statement per line; // comments and blank lines are skipped. */
function lines(text, ctx) {
  const out = [];
  String(text).split('\n').forEach((raw, i) => {
    const line = i + 1;
    const s = raw.replace(/\/\/.*$/, '').trim();
    if (!s) return;
    let m;
    if ((m = /^owner\s+(\S+)\s+(\S+)$/.exec(s))) {
      const element = ctx.ref(m[1], ['command', 'view'], line);
      const value = team(m[2], ctx, line);
      if (element && value) out.push({ element, name: 'owner', value, line });
    } else if ((m = /^note\s+(.+)$/.exec(s))) {
      out.push({ kind: 'note', text: m[1], line });
    } else {
      ctx.report({ message: `Expected "owner <element> <team>" or "note <text>"`, line });
    }
  });
  return out;
}

module.exports = defineExtension({
  namespace: 'example',
  version: '1.0.0',
  requires: { eventline: '^1.22' },
  annotations: { owner: { on: ['command', 'view'], parse: (raw, ctx) => team(raw, ctx) } },
  block: { parse: lines },
  sidecar: { parse: lines },
  rules: [{
    id: 'unowned-command',
    tier: 'extension',
    severity: 'info',
    category: 'ownership',
    title: 'A command has no owner',
    why: 'Every command should name the team that owns it.',
    fix: 'Add @example.owner(team) to the command, or an owner line in an example block or sidecar.',
    check(view) {
      const owners = view.overlay('example').elements;
      const out = [];
      for (const c of view.model.commands || []) {
        const key = ids.elementKey({ ...c, kind: 'command' });
        if (!(owners[key] && owners[key].owner)) out.push({ message: `Command ${c.name} has no owner`, line: c.line });
      }
      return out;
    },
  }],
  profiles: {
    strict: { includes: ['eventline:eventmodeling'], severity: { 'example.unowned-command': 'warn', 'eventline.many-events': 'warn' } },
  },
});
