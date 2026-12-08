import { A, B, C, NEXT_DAY } from './support/actuals-world';
import { ApiError } from './support/plan-world';
import { ReconciliationWorld } from './support/reconciliation-world';
import {
  DECLARED_FIGURES as FIGURES,
  DECLARED_POLICY as POLICY,
  declareLoss,
  feedReason,
  unitLossPolicy,
} from './support/declared-reconciliation-kit';

/**
 * Declared mode, the slice-less and review-item gates (split from declared-reconciliation.int-spec.ts at 400 lines,
 * P4 review #12): an empty period is neither submittable nor certifiable, a recompute re-resolves the slices, and an
 * open override conflict blocks the submission while a source reason change does not. Units A2 and A3 only. Test
 * data only.
 */
describe('declared-mode reconciliation: slices and review items (spec §4.4)', () => {
  const env = new ReconciliationWorld();
  let reason = '';

  const declare = (from: string, to: string, extra: Record<string, unknown>) =>
    declareLoss(env, from, to, extra);
  const lossPolicy = (
    unit: string,
    version: number,
    body: object,
    window?: [string, string | null],
  ) => unitLossPolicy(env, { unit, version, body, window });

  beforeAll(async () => {
    await env.start();
    reason = await feedReason(env);
  });
  afterAll(() => env.stop());

  it('an empty computed period (no slice, computed policy) is not submittable or certifiable', async () => {
    const unit = env.world.unitA2;
    // computed mode for this day only, above any declared version the other tests give the unit
    await lossPolicy(unit, 100, { ...POLICY, lossBasis: 'computed' }, [
      NEXT_DAY,
      '2027-03-03T02:30:00.000Z',
    ]);
    const starts = [
      NEXT_DAY,
      '2027-03-02T10:30:00.000Z',
      '2027-03-02T18:30:00.000Z',
    ];
    await env.materialize([unit], NEXT_DAY, '2027-03-03T02:30:00.000Z');
    const ids = await Promise.all(starts.map((at) => env.periodId(unit, at)));
    for (const id of ids) await env.recompute(id);
    const empty = await env.view(ids[0]);
    expect(empty.slices).toEqual([]);
    const refused = await env.submit(empty, env.admin, ids[0]).expect(422);
    expect(refused.body).toMatchObject({
      code: 'NO_COMPUTABLE_SLICE',
      message:
        'The calculation produced no computable slice; fix the period setup (see its warnings) and recompute before submitting.',
    });

    // approved before the gate existed: the day still cannot be certified
    await env.rows(
      `UPDATE accounting_revisions SET lifecycle = 'approved' WHERE period_id = ANY($1::uuid[])`,
      [ids],
    );
    const certify = await env
      .post(`production-days/${unit}/2027-03-02/certify`, {}, env.approver)
      .expect(422);
    expect(certify.body).toMatchObject({
      code: 'DAY_NOT_READY',
      message:
        'A period of this day has no computable figures; revise and recompute it before certifying.',
    });
    expect(JSON.stringify(certify.body)).toContain('NO_COMPUTABLE_SLICE');
  });

  it('an empty declared period (no slice) is not submittable, approvable or certifiable', async () => {
    const unit = env.world.unitA2;
    await lossPolicy(unit, 1, POLICY);
    await env.materialize([unit], A, NEXT_DAY);
    const periods = [A, B, C];
    const ids = await Promise.all(periods.map((at) => env.periodId(unit, at)));
    for (const id of ids) await env.recompute(id);
    const empty = await env.view(ids[0]);
    expect(empty.slices).toEqual([]);
    const refused = await env.submit(empty, env.admin, ids[0]).expect(422);
    expect(refused.body).toMatchObject({ code: 'NO_COMPUTABLE_SLICE' });

    // approved before the gate existed: the day still cannot be certified
    await env.rows(
      `UPDATE accounting_revisions SET lifecycle = 'approved' WHERE period_id = ANY($1::uuid[])`,
      [ids],
    );
    const day = await env
      .post(`production-days/${unit}/2027-03-01/certify`, {}, env.approver)
      .expect(422);
    expect(day.body).toMatchObject({ code: 'DAY_NOT_READY' });
    expect(JSON.stringify(day.body)).toContain('NO_COMPUTABLE_SLICE');
  });

  it('a recompute re-resolves the slices of a slice-less period', async () => {
    const unit = env.world.unitA2;
    const start = '2027-03-03T02:30:00.000Z';
    // declared policy without accounting product, two approved profiles, no plan: no slice
    await lossPolicy(unit, 1, POLICY);
    await env.materialize([unit], start, '2027-03-03T10:30:00.000Z');
    const id = await env.periodId(unit, start);
    const bare = await env.recompute(id);
    expect(bare.data.slices).toEqual([]);
    expect(bare.data.warnings.map((w) => w.code)).toContain(
      'ambiguous_default_product',
    );

    await lossPolicy(unit, 2, {
      ...POLICY,
      accountingProductId: env.products.p1,
    });
    const resolved = await env.recompute(id);
    expect(resolved.data.slices).toEqual([
      expect.objectContaining({
        productId: env.products.p1,
        source: 'profile_default',
      }),
    ]);
    expect(resolved.data.warnings.map((w) => w.code)).not.toContain(
      'ambiguous_default_product',
    );
    expect((await env.view(id)).slices).toHaveLength(1);
  });

  it('an open source_reason_changed item does not block the submission; an open override conflict does', async () => {
    // unit A3: one approved profile (default-product slice), declared mode from 2026
    const unit = env.world.unitA3;
    await lossPolicy(unit, 1, POLICY);
    await env.materialize([unit], A, NEXT_DAY);
    const shifts = [A, B, C];
    const review = async (i: number, kind: string): Promise<string> => {
      const id = await declare(shifts[i], shifts[i + 1], {
        unitId: unit,
        reasonCodeId: reason,
        declaredFigures: { ...FIGURES, sourceStatus: 'CONFIRMED' },
      });
      await env.rows(
        `INSERT INTO event_review_items (tenant_id, row_version, event_id, kind, field, state)
         VALUES ($1, 1, $2, $3, 'reason', 'open')`,
        [env.world.tenantA, id, kind],
      );
      const periodId = await env.periodId(unit, shifts[i]);
      await env.recompute(periodId);
      return periodId;
    };

    const advisory = await review(0, 'source_reason_changed');
    await env.submit(await env.view(advisory), env.admin, advisory).expect(200);

    const conflict = await review(1, 'source_vs_override_conflict');
    const refused = await env
      .submit(await env.view(conflict), env.admin, conflict)
      .expect(422);
    expect((refused.body as ApiError).code).toBe('OPEN_REVIEW_ITEMS');
  });
});
