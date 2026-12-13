import { DataSource } from 'typeorm';
import { ProductionPeriod } from '../../src/periods/entities/production-period.entity';
import { PeriodRebuildService } from '../../src/periods/period-rebuild.service';
import { PeriodSweepJob } from '../../src/periods/period-sweep.job';
import { SliceResolverService } from '../../src/periods/slice-resolver.service';
import { serviceActor } from '../../src/reconciliation/workflow-recorder';
import { A, ActualsWorld, NEXT_DAY } from './support/actuals-world';
import { insertCadenceRows } from './support/cadence-world';

const DATE = '2027-03-01';
const REFUSED = { response: { code: 'POLICY_NOT_APPROVED' } };

/**
 * N4 / C04 (review of 11 Dec 2026): source priority signed off first, loss accounting (declared) later. Until then no
 * period is created on an assumed basis or grain; afterwards the periods are the declared ones. Unit A1 makes P1 and P2
 * without a plan, so an assumed computed basis would give shift periods without a slice; the declared rule gives one day
 * period of its accounting product P2. Test data only.
 */
describe('periods before loss accounting is approved', () => {
  const env = new ActualsWorld();

  const setRule = (approved: boolean) =>
    env.rows(
      `UPDATE accounting_policies SET approved_at = ${approved ? 'now()' : 'NULL'}, body = $2::jsonb
        WHERE tenant_id = $1 AND policy_kind = 'loss_accounting'`,
      [
        env.world.tenantA,
        JSON.stringify({
          lossBasis: 'declared',
          targetSource: 'declared',
          accountingProductId: env.products.p2,
        }),
      ],
    );
  const sweep = () =>
    env.app.get(PeriodSweepJob).sweep(new Date('2027-03-01T08:00:00Z'));
  const periods = () =>
    env.rows<{ id: string; grain: string; product: string | null }>(
      `SELECT p.id, p.grain, s.product_id AS product FROM current_production_periods p
         LEFT JOIN period_product_slices s ON s.period_id = p.id AND s.superseded_at IS NULL
        WHERE p.unit_id = $1 AND p.local_date = $2::date`,
      [env.world.unitA1, DATE],
    );
  const rebuild = (onApproved: 'refuse' | 'skip') =>
    env.app.get(DataSource).transaction((manager) =>
      env.app.get(PeriodRebuildService).rebuildDays(manager, {
        tenantId: env.world.tenantA,
        unitId: env.world.unitA1,
        fromDate: DATE,
        toDate: null,
        reason: 'test',
        onApproved,
        actor: serviceActor('test'),
      }),
    );

  beforeAll(async () => {
    await env.start();
    await insertCadenceRows(env, env.world.unitA1, [
      { fromDate: DATE, grain: 'day' },
    ]);
    await setRule(false);
  });
  afterAll(() => env.stop());

  it('creates nothing and says which rule is missing', async () => {
    await sweep();
    expect(await periods()).toEqual([]);
    const refused = await env
      .post('production-periods/materialize', {
        unitIds: [env.world.unitA1],
        from: A,
        to: NEXT_DAY,
      })
      .expect(422);
    expect(refused.body).toMatchObject({
      code: 'POLICY_NOT_APPROVED',
      details: { kind: 'loss_accounting' },
    });
  });

  it('then creates the declared periods, never shift periods of an assumed basis', async () => {
    await setRule(true);
    await sweep();
    expect(await periods()).toMatchObject([
      { grain: 'day', product: env.products.p2 },
    ]);
  });

  it('a recompute of an uncovered period writes no slice and its job names the cause', async () => {
    const [{ id }] = await periods();
    await setRule(false);
    await env.rows(
      `UPDATE period_product_slices SET superseded_at = now() WHERE period_id = $1`,
      [id],
    );
    await env
      .post(`production-periods/${id}/recompute`, {}, env.admin)
      .expect(202);
    await env.runActuals();
    expect(await periods()).toMatchObject([{ product: null }]);
    const [job] = await env.rows<{ error_code: string }>(
      `SELECT error_code FROM actuals_jobs WHERE period_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [id],
    );
    expect(job.error_code).toBe('POLICY_NOT_APPROVED');
  });

  it('a message about a wider range leaves the uncovered periods alone; a person is refused', async () => {
    const { manager } = env.app.get(DataSource);
    const [{ id }] = await periods();
    const found = await manager.findBy(ProductionPeriod, { id });
    const slices = env.app.get(SliceResolverService);
    await expect(slices.resolve(manager, found)).rejects.toMatchObject(REFUSED);
    expect(
      await slices.resolve(manager, found, { skipUncovered: true }),
    ).toEqual([]);

    await expect(rebuild('refuse')).rejects.toMatchObject(REFUSED);
    expect(await rebuild('skip')).toMatchObject({
      keptDates: [DATE],
      rebuiltDates: [],
    });
    expect((await periods()).map((p) => p.id)).toEqual([id]);
  });
});
