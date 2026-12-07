import { resetAppConfigForTests } from '../../src/config/app-config';
import {
  ApiError,
  DAY2,
  DAY3,
  PlanBody,
  PlanWorld,
} from './support/plan-world';

const DAY1_NOON = '2027-03-01T14:30:00Z';
const DAY2_NOON = '2027-03-02T14:30:00Z';
const DAY3_NOON = '2027-03-03T14:30:00Z';
const DAY4 = '2027-03-04T02:30:00Z';

/**
 * P5 5.2 (P02): a single-stream unit makes one product at a time, so approved sequential plans of one scenario
 * and unit never overlap, whatever the product (409 `PLAN_OVERLAP` naming the approved plan; the
 * `EX_plan_product_slices_sequential_unit_no_overlap` constraint refuses it in the database too). Concurrent
 * streams of different products still overlap (per-product rule kept). A new version of the same plan with
 * another campaign split approves: the previous approved version is superseded first.
 * Concurrent streams are enabled by the CONCURRENT_PRODUCTS flag in this branch; after P6 6.6 by the profile
 * capacity model.
 */
describe('plan approval: single-stream plans overlap per unit (5.2, P02)', () => {
  const env = new PlanWorld();
  const flag = process.env.CONCURRENT_PRODUCTS;
  let first: PlanBody;
  let second: PlanBody;

  beforeAll(() => env.start());
  afterAll(async () => {
    process.env.CONCURRENT_PRODUCTS = flag;
    resetAppConfigForTests();
    await env.stop();
  });

  async function generated(
    overrides: Record<string, unknown>,
  ): Promise<PlanBody> {
    const plan = await env.createPlan(overrides);
    await env.generate(plan.id, 1);
    return plan;
  }

  const approve = (planId: string, expectedVersion = 1) =>
    env.post(
      `production-plans/${planId}/approve`,
      { expectedVersion },
      env.approver,
    );

  it('two sequential plans of different products on one unit overlap: the second approval is 409 naming the first', async () => {
    first = await generated({
      name: 'P1 day 1',
      slices: [{ productId: env.products.p1 }],
    });
    await approve(first.id).expect(200);
    second = await generated({
      name: 'P2 from noon',
      validFrom: DAY1_NOON,
      validTo: DAY2_NOON,
      slices: [{ productId: env.products.p2 }],
    });
    const response = await approve(second.id).expect(409);
    expect(response.body as ApiError).toMatchObject({
      code: 'PLAN_OVERLAP',
      details: {
        conflicts: [expect.objectContaining({ planId: first.id, version: 1 })],
      },
    });
  });

  it('the database refuses two overlapping approved sequential slices of one unit', async () => {
    await expect(
      env.rows(
        `UPDATE plan_product_slices SET is_approved = true
          WHERE plan_version_id IN (SELECT id FROM plan_versions WHERE plan_id = $1)`,
        [second.id],
      ),
    ).rejects.toThrow('EX_plan_product_slices_sequential_unit_no_overlap');
  });

  it('guard: independent-stream plans of two products on one unit still approve (per-product rule kept)', async () => {
    process.env.CONCURRENT_PRODUCTS = 'true';
    resetAppConfigForTests();
    const stream = (productId: string, name: string) =>
      generated({
        name,
        unitId: env.world.unitA2,
        basis: 'time',
        headerTarget: null,
        slices: [{ productId, stream: 'independent' }],
      });
    const a = await stream(env.products.p1, 'A2 P1 stream');
    const b = await stream(env.products.p2, 'A2 P2 stream');
    await approve(a.id).expect(200);
    await approve(b.id).expect(200);
  });

  it("re-approving a plan's new version with another campaign split is 200: the previous version is superseded first", async () => {
    const plan = await generated({
      name: 'campaign split',
      validFrom: DAY3,
      validTo: DAY4,
      slices: [{ productId: env.products.p1 }],
    });
    await approve(plan.id).expect(200);
    await env
      .post(`production-plans/${plan.id}/versions`, {
        changeReason: 'TRAIN-B campaign from noon',
        slices: [
          { productId: env.products.p1, campaignTo: DAY3_NOON },
          { productId: env.products.p2, campaignFrom: DAY3_NOON },
        ],
      })
      .expect(201);
    await env.generate(plan.id, 2);
    await approve(plan.id, 2).expect(200);
    const v1 = await env
      .get(`production-plans/${plan.id}/versions/1`)
      .expect(200);
    expect(v1.body).toMatchObject({ approvalState: 'superseded' });
    const approved = await env.rows<{ version: number }>(
      `SELECT DISTINCT v.version FROM plan_product_slices s JOIN plan_versions v ON v.id = s.plan_version_id
        WHERE v.plan_id = $1 AND s.is_approved`,
      [plan.id],
    );
    expect(approved).toEqual([{ version: 2 }]);
  });

  it('a sequential plan on another day of the unit approves', async () => {
    const later = await generated({
      name: 'P2 day 2',
      validFrom: DAY2,
      validTo: DAY3,
      slices: [{ productId: env.products.p2 }],
    });
    await approve(later.id).expect(200);
  });
});
