import { randomUUID } from 'crypto';
import { signToken } from './test-app';
import { ActualsWorld } from './actuals-world';
import type { PeriodGrain } from '../../../src/domain/cadence/period-grain';
import {
  PeriodRebuildService,
  RebuildResult,
} from '../../../src/periods/period-rebuild.service';
import { serviceActor } from '../../../src/reconciliation/workflow-recorder';

/** A tenant-wide user of tenant A with only `role` (the plant-wide approver of a loss accounting version). */
export async function tenantUser(
  world: ActualsWorld,
  role: string,
): Promise<string> {
  const userId = randomUUID();
  const tenantId = world.world.tenantA;
  await world.rows(
    `INSERT INTO users (id, name, email, password_hash, role, tenant_id) VALUES ($1, 'plant user', $2, 'x', 'Operator', $3)`,
    [userId, `${userId}@test.local`, tenantId],
  );
  await world.rows(
    `INSERT INTO user_scopes (tenant_id, user_id, scope_kind, scope_id, role, row_version) VALUES ($1, $2, 'tenant', $1, $3, 1)`,
    [tenantId, userId, role],
  );
  return signToken(world.app, { userId, tenantId, role });
}

/**
 * P4 4.1: drafts (as `admin`) and approves (as a plant-wide manager approver) a plant-wide declared
 * `loss_accounting` version of tenant A. With `effectiveFrom` it is a commissioning backdate: call it before
 * periods exist, as the backdate guard requires. Returns the version id. Test data only.
 */
export async function declaredPlant(
  world: ActualsWorld,
  effectiveFrom?: string,
): Promise<string> {
  const backdate = effectiveFrom
    ? {
        effectiveFrom,
        backdateReason:
          'commissioning: declared loss accounting since start-up',
      }
    : {};
  const draft = await world
    .post('loss-accounting/versions', {
      lossBasis: 'declared',
      targetSource: 'declared',
      ...backdate,
    })
    .expect(201);
  const id = (draft.body as { id: string }).id;
  const approver = await tenantUser(world, 'manager_approver');
  await world
    .post(`loss-accounting/versions/${id}/approve`, {}, approver)
    .expect(200);
  return id;
}

/** P4 4.2a: drafts (as `admin`) and approves (a plant-wide manager approver) a unit-scoped `loss_accounting` version. */
export async function unitVersion(
  world: ActualsWorld,
  unitId: string,
  body: Record<string, unknown>,
): Promise<string> {
  const draft = await world
    .post('loss-accounting/versions', { unitId, ...body })
    .expect(201);
  const id = (draft.body as { id: string }).id;
  const approver = await tenantUser(world, 'manager_approver');
  await world
    .post(`loss-accounting/versions/${id}/approve`, {}, approver)
    .expect(200);
  return id;
}

/** P4 4.2a: approved cadence rows of a unit written by SQL (no request, no rebuild). Test data only. */
export async function insertCadenceRows(
  world: ActualsWorld,
  unitId: string,
  rows: Array<{ fromDate: string; grain: PeriodGrain }>,
): Promise<void> {
  const requestId = randomUUID();
  for (const row of rows) {
    await world.rows(
      `INSERT INTO unit_period_grains (tenant_id, row_version, unit_id, from_date, grain, reason, request_id, state, approved_at)
       VALUES ($1, 1, $2, $3, $4, 'test cadence', $5, 'approved', now())`,
      [world.world.tenantA, unitId, row.fromDate, row.grain, requestId],
    );
  }
}

/**
 * P4 4.2a: an approved revision on every current period of the unit on `date`, written by SQL as other period specs do
 * (the cadence guards read only the revision's lifecycle; the full declared approval is covered by the period specs).
 */
export async function approvePeriodOn(
  world: ActualsWorld,
  unitId: string,
  date: string,
): Promise<void> {
  await world.rows(
    `INSERT INTO accounting_revisions (tenant_id, row_version, period_id, revision, lifecycle)
     SELECT p.tenant_id, 1, p.id, coalesce((SELECT max(r.revision) FROM accounting_revisions r WHERE r.period_id = p.id), 0) + 1,
            'approved'
       FROM current_production_periods p WHERE p.unit_id = $1 AND p.local_date = $2::date`,
    [unitId, date],
  );
}

/**
 * P4 4.2b (A14): an approved shift cadence row of a unit from `fromDate` (default: before the worlds' March 2027
 * periods), so a declared version accounts it declared; idempotent. Test data only.
 */
export async function ensureShiftCadence(
  world: ActualsWorld,
  unitId: string,
  fromDate = '2027-02-01',
): Promise<void> {
  await world.rows(
    `INSERT INTO unit_period_grains (tenant_id, row_version, unit_id, from_date, grain, reason, request_id, state, approved_at)
     VALUES ($1, 1, $2, $3, 'shift', 'test cadence', $4, 'approved', now())
     ON CONFLICT DO NOTHING`,
    [world.world.tenantA, unitId, fromDate, randomUUID()],
  );
}

/**
 * P4 4.5: approved cadence rows written by SQL (`insertCadenceRows`), then the unit's current periods rebuilt from the
 * first row's date on, as an approved request would. Test data only.
 */
export async function approvedCadence(
  world: ActualsWorld,
  unitId: string,
  rows: Array<{ fromDate: string; grain: PeriodGrain }>,
): Promise<RebuildResult> {
  await insertCadenceRows(world, unitId, rows);
  const fromDate = rows.map((row) => row.fromDate).sort()[0];
  return world.harness.dataSource.transaction((manager) =>
    world.app.get(PeriodRebuildService).rebuildDays(manager, {
      tenantId: world.world.tenantA,
      unitId,
      fromDate,
      toDate: null,
      reason: 'test cadence',
      onApproved: 'refuse',
      actor: serviceActor('test'),
    }),
  );
}
