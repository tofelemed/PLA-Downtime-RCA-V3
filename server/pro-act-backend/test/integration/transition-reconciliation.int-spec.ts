import { Dec } from '../../src/domain/actuals/decimal';
import { A, B, HOUR } from './support/actuals-world';
import { plus } from './support/accounting-world';
import {
  ReconciliationBody,
  ReconciliationWorld,
} from './support/reconciliation-world';

interface StatementView {
  shortfall: string | null;
  idleNoDemand: string;
  transitionWithinStandard: string;
  grossAttributed: string;
  unaccounted: string | null;
}

type ViewWithStatement = ReconciliationBody & {
  statement: StatementView | null;
};

/**
 * P5 review C1 on real Postgres: under the default `transitionAllowanceInPlan = loss` (5.1) a grade change's
 * plan lines are attributed in the reconciliation exactly as in the statement — the residual the submission
 * gate reads equals the statement's Unaccounted, so a grade-change shift explained to the tonne submits with
 * residual 0 and the statement shows no Unaccounted. Shift A of unit A1 (plan 1000 t, output 850 t), a 1 h
 * P2 → P1 change from the shift start against a 2 h approved standard. Test data only.
 */
describe('grade change in the reconciliation (P5 review C1)', () => {
  const env = new ReconciliationWorld();
  let reason = '';

  const view = async () => (await env.view()) as ViewWithStatement;

  beforeAll(async () => {
    await env.start();
    reason = await env.reasonCode('C1-STOP');
    const created = await env
      .post('transition-standards', {
        unitId: env.world.unitA1,
        fromProductId: env.products.p2,
        toProductId: env.products.p1,
        referenceSeconds: '7200',
        sampleCount: 5,
        evidence: 'test reference',
        effectiveFrom: '2026-01-01T00:00:00Z',
      })
      .set('Idempotency-Key', 'c1-standard')
      .expect(201);
    await env
      .post(
        `transition-standards/${(created.body as { id: string }).id}/approve`,
        {},
        env.approver,
      )
      .set('Idempotency-Key', 'c1-standard-approve')
      .expect(200);
    await env.lossEvent(env.world.unitA1, A, 1, {
      physicalType: 'grade_transition',
      scheduleClass: 'planned',
      oeeComponent: 'performance',
      fromProductId: env.products.p2,
      toProductId: env.products.p1,
      description: 'test transition',
    });
    await env.settle();
  });
  afterAll(() => env.stop());

  it('counts the transition allowance as attributed: the residual equals the statement Unaccounted', async () => {
    const current = await view();
    const allowance = current.candidates.filter(
      (c) => c.kind === 'transition_allowance',
    );
    expect(allowance.length).toBeGreaterThan(0);
    const transition = allowance.reduce(
      (s, c) => s.plus(c.effectiveQuantity),
      new Dec(0),
    );
    expect(transition.gt(0)).toBe(true);
    expect(current.slices).toHaveLength(1);
    const [slice] = current.slices;
    expect(new Dec(slice.attributed).gte(transition)).toBe(true);
    expect(current.statement?.transitionWithinStandard).toBe(
      transition.toString(),
    );
    expect(current.statement?.unaccounted).toBe(slice.residual);
  });

  it('a grade-change shift explained to the tonne submits with residual 0 and no Unaccounted', async () => {
    const current = await view();
    const residual = new Dec(current.slices[0].residual as string);
    expect(residual.gt(0)).toBe(true);
    // the world's output (850 t) exceeds its sustained rate (800 t), so the transition claims more than the
    // measured performance component (LA-02b): the shift supervisor confirms it as an adjustment with a reason
    const confirmed = current.candidates
      .filter((c) => c.kind.startsWith('transition_'))
      .map((c) => ({
        action: 'adjust',
        autoKey: c.autoKey,
        quantity: c.quantity,
        reason: 'confirmed against the shift log',
      }));
    await env
      .saveLines(current, [
        ...confirmed,
        {
          action: 'manual',
          sliceId: current.slices[0].sliceId,
          kind: 'availability',
          quantity: residual.toString(),
          missingEvent: true,
          evidenceType: 'log',
          evidenceRef: 'shift log',
          reasonCodeId: reason,
          reason: 'feed outage',
        },
      ])
      .expect(200);
    const saved = await view();
    expect(saved.slices[0].residual).toBe('0');
    const submitted = await env.submit(saved);
    expect(submitted.status).toBe(200);
    const after = await view();
    expect(after.revision.lifecycle).toBe('in_review');
    expect(after.statement?.unaccounted).toBe('0');
    expect(after.statement?.grossAttributed).toBe(after.slices[0].gap);
  });

  it('the approved ledger keeps the transition lines (they are part of the approved plan ledger)', async () => {
    const submitted = await view();
    await env.approve(submitted).expect(200);
    const rows = await env.rows<{ kind: string }>(
      `SELECT DISTINCT a."kind"::text AS "kind" FROM "approved_loss_lines" a WHERE a."period_id" = $1`,
      [env.periodA1],
    );
    expect(rows.map((r) => r.kind)).toContain('transition_allowance');
  });

  it('counts an idle stop (no demand) as attributed: its plan line is a candidate and the residual equals the statement Unaccounted', async () => {
    await env.lossEvent(env.world.unitA1, plus(B, HOUR), 1, {
      oeeComponent: 'idle',
      description: 'test idle stop',
    });
    await env.settle();
    const current = (await env.view(env.periodB1)) as ViewWithStatement;
    const idle = current.candidates.filter(
      (c) => c.kind === 'schedule_exclusion',
    );
    expect(idle.length).toBeGreaterThan(0);
    const quantity = idle.reduce(
      (s, c) => s.plus(c.effectiveQuantity),
      new Dec(0),
    );
    expect(quantity.gt(0)).toBe(true);
    expect(current.statement?.idleNoDemand).toBe(quantity.toString());
    expect(current.statement?.unaccounted).toBe(current.slices[0].residual);
  });
});
