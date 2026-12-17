'use strict';

/* A fixed eventline host for the kernel's own tests, so they read nothing from eventline. */
const rule = (id, profile, severity, extra = {}) => ({ id, tier: 'core', severity, category: 'hints', title: id, why: 'why', fix: 'fix', profile, ...extra });

module.exports = {
  namespace: 'eventline',
  version: '1.22.0',
  rules: [
    rule('missing-event', 'core', 'error'),
    rule('many-events', 'eventmodeling', 'info'),
    rule('slice-multiple-views', 'eventmodeling', 'info'),
    rule('route-duplicate', 'slicerm', 'warn'),
    rule('unreadable', undefined, 'error', { tier: 'invariant' }),
  ],
  profiles: {
    core: {},
    eventmodeling: {},
    slicerm: { includes: ['eventline:eventmodeling'], severity: { 'eventline.slice-multiple-views': 'warn' } },
    workshop: { includes: ['eventline:eventmodeling'], demote: 'info' },
  },
};
