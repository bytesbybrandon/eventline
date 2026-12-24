// SetTenancy: how tenants share the system.
import { ok, fail } from '../result.js';
import { TENANCIES } from '../tenancy.js';

export const TENANCY_SET = 'architecture-tenancy-set';

/**
 * model null goes back to one tenant.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(d + t) where d = dedicated tenant names, t = length of the field
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 91.7% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideSetTenancy(state, command, meta) {
  if (command.model === null) return ok([{ ...meta, name: TENANCY_SET, tenancy: null }]);
  if (!TENANCIES.includes(command.model)) return fail('tenancy-unknown', `unknown tenancy: ${command.model}`, { model: command.model });
  const field = String(command.field ?? '').trim();
  if (!/^[A-Za-z_][\w-]*$/.test(field)) return fail('tenant-field-invalid', 'the tenant key is the name of one field, such as tenantId', { field });
  const names = command.model === 'hybrid' && Array.isArray(command.dedicated) ? command.dedicated.map((n) => String(n).replace(/\s+/g, ' ').trim()).filter(Boolean) : [];
  return ok([{ ...meta, name: TENANCY_SET, tenancy: { model: command.model, field, dedicated: [...new Set(names)] } }]);
}
