import { authenticate } from '../../test-utils/api-helpers';
import { approveShiftA } from '../../test-utils/pla-world';
import { seedDashboardWorld } from '../../test-utils/dashboard-world';
import { call } from './admin-helpers';

/** A unit and a window whose periods are all approved: the approved-only exports are offered for it. */
export interface ApprovedWindow {
  unitId: string;
  from: string;
  to: string;
  /** reused from an earlier approved export, or created for this run */
  source: 'reused' | 'created';
}

interface ExportJob {
  reportType: string;
  state: string;
  status: string;
  filters: { from: string | null; to: string | null; unitIds: string[] | null };
}

interface OeeBody {
  isProvisional?: boolean;
  data?: { calculationRunIds: string[] };
}

const HOUR = 3_600_000;
const MANAGER = { email: 'manager@acme.com', password: 'demo123' };
const ENGINEER = { email: 'engineer@acme.com', password: 'demo123' };

/**
 * The Reports exports' own test (`report-exports.tsx`): the operational OEE by day, approved revisions only, is
 * not provisional, so every period of the window is approved and calculated.
 */
export async function isFullyApproved(token: string, headers: Record<string, string>, window: Omit<ApprovedWindow, 'source'>): Promise<boolean> {
  const query = new URLSearchParams({ unitIds: window.unitId, from: window.from, to: window.to, groupBy: 'day', policy: 'operational', approvedOnly: 'true' });
  const report = await call<OeeBody>(token, 'GET', `/v2/reports/oee?${query.toString()}`, undefined, headers);
  return report.status === 200 && report.body.isProvisional === false && (report.body.data?.calculationRunIds.length ?? 0) > 0;
}

/** Earlier completed approved period-summary exports of the plant: their scopes, newest first. */
async function earlierScopes(token: string, headers: Record<string, string>): Promise<Array<Omit<ApprovedWindow, 'source'>>> {
  const jobs = await call<{ items: ExportJob[] }>(token, 'GET', '/v2/exports?limit=50', undefined, headers);
  if (jobs.status !== 200) throw new Error(`GET /v2/exports: ${jobs.status}`);
  return jobs.body.items
    .filter((job) => job.reportType === 'period_summary' && job.state === 'completed' && job.status === 'approved')
    .flatMap((job) => (job.filters.from && job.filters.to && job.filters.unitIds?.length ? [{ unitId: job.filters.unitIds[0], from: job.filters.from, to: job.filters.to }] : []));
}

/**
 * A fully approved window in Demo Plant. A scope of an earlier approved export is reused while all its periods are
 * still approved (later edits or new periods can reopen one); else a new "E2E PD …" world is seeded through the API
 * and its shift A reconciled, submitted by the engineer and approved by the manager (pla-world.ts).
 */
export async function findOrCreateApprovedWindow(viewerToken: string, headers: Record<string, string>): Promise<ApprovedWindow> {
  for (const scope of await earlierScopes(viewerToken, headers)) {
    if (await isFullyApproved(viewerToken, headers, scope)) return { ...scope, source: 'reused' };
  }
  const manager = await authenticate(MANAGER.email, MANAGER.password);
  const engineer = (await authenticate(ENGINEER.email, ENGINEER.password)).accessToken;
  const world = await seedDashboardWorld(manager.accessToken, (manager.user as { tenantId: string }).tenantId);
  await approveShiftA(engineer, manager.accessToken, world);
  const window = { unitId: world.unitId, from: new Date(world.dayStart).toISOString(), to: new Date(world.dayStart + 8 * HOUR).toISOString() };
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (await isFullyApproved(viewerToken, headers, window)) return { ...window, source: 'created' };
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`the created window ${window.from} – ${window.to} did not read as approved within 60 s`);
}
