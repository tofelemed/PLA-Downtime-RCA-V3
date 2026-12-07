import { approvePlantRuleDrafts, authenticate } from './api-helpers';
import { randomUUID } from 'node:crypto';
import { call } from './downtime-world';
import { grantPlantRole } from './finance-users';

/**
 * Plan 3.10 prerequisite e2e (finance screens). The valuation policy is tenant-wide (no unit scope), so
 * its test draft lives in a dedicated "E2E Test Tenant finance" (created once by the SuperAdmin, reused)
 * with its own author `e2e-finance-author@acme.com` (TenantAdmin there, granted finance_maintainer and
 * finance_approver so the separation-of-duties refusal is the one tested, SME V1) — never in Demo Plant,
 * whose policy versions are the owner's finance decision. USD only (owner decision 9): there are no FX rates.
 */
export const FINANCE_TENANT = { name: 'E2E Test Tenant finance', code: 'E2E-TENANT-FINANCE' };
/** v2 plant creation body beyond name and code (P1 1.6: the HDPE week; the time zone is required). */
const FINANCE_PLANT_SETTINGS = { timezone: 'Asia/Tehran', weekStart: 'saturday', weekendDays: [4, 5] };
const FINANCE_ORG = { name: 'E2E Test Org finance', code: 'E2E-ORG-FINANCE' };
export const FINANCE_AUTHOR = { email: 'e2e-finance-author@acme.com', password: 'E2e-finance-1!' };

interface Named {
  id: string;
  name: string;
  code?: string;
}

async function listOf(token: string, path: string): Promise<Named[]> {
  const result = await call<Named[] | { items?: Named[] }>(token, 'GET', path);
  if (result.status !== 200) throw new Error(`${path}: ${result.status} ${JSON.stringify(result.body)}`);
  return Array.isArray(result.body) ? result.body : (result.body.items ?? []);
}

async function createOnce(token: string, path: string, wanted: { name: string; code: string }, extra: Record<string, unknown> = {}): Promise<string> {
  const existing = (await listOf(token, path)).find((entry) => entry.code === wanted.code || entry.name === wanted.name);
  if (existing) return existing.id;
  const created = await call<{ id: string }>(token, 'POST', path, { ...wanted, ...extra }, { 'Idempotency-Key': randomUUID() });
  if (created.status !== 201 && created.status !== 200) throw new Error(`${path}: ${created.status} ${JSON.stringify(created.body)}`);
  return created.body.id;
}

/** The finance test tenant and its author (both finance roles there). */
export async function ensureFinanceTenant(superAdmin: string): Promise<{ tenantId: string; organizationId: string; author: string }> {
  const organizationId = await createOnce(superAdmin, '/organizations', FINANCE_ORG);
  const tenantId = await createOnce(superAdmin, '/v2/tenants', FINANCE_TENANT, { organizationId, ...FINANCE_PLANT_SETTINGS });
  // its plant rules are drafts until signed off (6.3a, N4); idempotent for a reused plant
  await approvePlantRuleDrafts(superAdmin, tenantId);
  const registered = await call(superAdmin, 'POST', '/auth/register', { name: 'E2E finance author', ...FINANCE_AUTHOR, role: 'TenantAdmin', tenantId, organizationId });
  if (registered.status !== 201 && registered.status !== 409) throw new Error(`register author: ${registered.status} ${JSON.stringify(registered.body)}`);
  for (const role of ['finance_maintainer', 'finance_approver']) await grantPlantRole(superAdmin, tenantId, FINANCE_AUTHOR.email, role);
  const session = await authenticate(FINANCE_AUTHOR.email, FINANCE_AUTHOR.password);
  const user = session.user as { tenantId?: string } | null;
  if (user?.tenantId !== tenantId) throw new Error(`${FINANCE_AUTHOR.email} is not a member of ${FINANCE_TENANT.name}`);
  return { tenantId, organizationId, author: session.accessToken };
}

export interface PolicySummary {
  id: string;
  version: number;
  approved: boolean;
  notes: string | null;
}

export async function policiesOf(token: string): Promise<PolicySummary[]> {
  const list = await call<{ items: PolicySummary[] }>(token, 'GET', '/v2/valuation-policies?limit=100');
  if (list.status !== 200) throw new Error(`valuation-policies: ${list.status}`);
  return list.body.items.map(({ id, version, approved, notes }) => ({ id, version, approved, notes }));
}
