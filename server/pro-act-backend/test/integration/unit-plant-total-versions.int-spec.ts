import { randomUUID } from 'crypto';
import { monthCloseDefault } from '../../src/domain/close/month-close-policy';
import { A, B, C, HOUR } from './support/actuals-world';
import { AccountingWorld, plus } from './support/accounting-world';
import { ApiError } from './support/plan-world';
import { signToken } from './support/test-app';

interface VersionBody {
  id: string;
  state: string;
  version: number;
  countsInPlantTotal: boolean;
  selfDecided: boolean;
}

interface PlantTotalBody {
  countedUnitIds: string[];
  leftOutUnitIds: string[];
}

interface StatementBody {
  data: { total: { plantTotal: PlantTotalBody } | null };
}

/**
 * P5 review I7 on real Postgres (owner rule: two-person approval, SuperAdmin self-approves): "counts in plant total"
 * changes through an effective-dated version. Units A1 and A2 have an approved plan, output and a 1 h stop on
 * shifts A and B; A3 is off and has no periods. A1 leaves the plant total from B (shift B): the window of shift A
 * keeps counting it, shift B's leaves it out. Once March's close is past open, a change starting inside March or
 * retiring the version that starts in it is 409 MONTH_CLOSED, and shift A's total is unchanged. Test data only.
 */
describe('counts in plant total is an effective-dated, approved change (P5 review I7)', () => {
  const env = new AccountingWorld();
  let superAdmin = '';
  let a1OffId = '';

  const draft = (unitId: string, body: object, token = env.admin) =>
    env.post(
      'unit-plant-total-versions',
      { unitId, reason: 'A1 feeds A2, which measures it again', ...body },
      token,
    );
  const counted = async (from: string, to: string) => {
    const body = (
      await env.get(`reports/loss-statement?from=${from}&to=${to}`).expect(200)
    ).body as StatementBody;
    return body.data.total?.plantTotal ?? null;
  };

  beforeAll(async () => {
    await env.start();
    const { unitA1, unitA2, unitA3 } = env.world;
    for (const unitId of [unitA1, unitA2]) await env.approvedPlan(unitId);
    await env.materialize([unitA1, unitA2]);
    for (const unitId of [unitA1, unitA2]) {
      await env.outputEvent(unitId, A, C, '600');
      await env.lossEvent(unitId, plus(A, HOUR), 1);
      await env.lossEvent(unitId, plus(B, HOUR), 1);
    }
    await env.settle();
    await env.rows(
      `UPDATE "units" SET "counts_in_plant_total" = false WHERE "id" = $1`,
      [unitA3],
    );
    superAdmin = signToken(env.app, {
      userId: randomUUID(),
      tenantId: env.world.tenantA,
      role: 'SuperAdmin',
    });
  });
  afterAll(() => env.stop());

  it('an analyst cannot draft; the author cannot approve (403 SEPARATION_OF_DUTIES); another approver can', async () => {
    await draft(
      env.world.unitA1,
      { countsInPlantTotal: false, effectiveFrom: B },
      env.analyst,
    ).expect(403);
    await draft(env.world.unitA1, {
      countsInPlantTotal: 'no',
      effectiveFrom: B,
    }).expect((response) => expect([400, 422]).toContain(response.status));
    const created = (
      await draft(env.world.unitA1, {
        countsInPlantTotal: false,
        effectiveFrom: B,
      }).expect(201)
    ).body as VersionBody;
    expect(created).toMatchObject({ state: 'draft', version: 1 });
    const own = await env
      .post(`unit-plant-total-versions/${created.id}/approve`, {})
      .expect(403);
    expect((own.body as ApiError).code).toBe('SEPARATION_OF_DUTIES');
    const approved = (
      await env
        .post(
          `unit-plant-total-versions/${created.id}/approve`,
          {},
          env.approver,
        )
        .expect(200)
    ).body as VersionBody;
    expect(approved).toMatchObject({ state: 'approved', selfDecided: false });
    a1OffId = created.id;
  });

  it('a window before the change keeps counting A1; the window after it leaves A1 out', async () => {
    const { unitA1, unitA2 } = env.world;
    expect((await counted(A, B))?.countedUnitIds.sort()).toEqual(
      [unitA1, unitA2].sort(),
    );
    const after = await counted(B, C);
    expect(after?.countedUnitIds).toEqual([unitA2]);
    expect(after?.leftOutUnitIds).toContain(unitA1);
  });

  it('a SuperAdmin approves its own draft (owner rule)', async () => {
    const created = (
      await draft(
        env.world.unitA2,
        { countsInPlantTotal: true, effectiveFrom: B },
        superAdmin,
      ).expect(201)
    ).body as VersionBody;
    const approved = (
      await env
        .post(`unit-plant-total-versions/${created.id}/approve`, {}, superAdmin)
        .expect(200)
    ).body as VersionBody;
    expect(approved).toMatchObject({ state: 'approved', selfDecided: true });
  });

  it('a closed month keeps its totals: 409 MONTH_CLOSED for a change or a retirement reaching into it', async () => {
    const [policy] = await env.rows<{ id: string; version: number }>(
      `INSERT INTO accounting_policies (tenant_id,row_version,policy_kind,scope_key,version,body,effective_from,approved_at)
       VALUES ($1,1,'month_close','tenant',(SELECT coalesce(max(version),0)+1 FROM accounting_policies
         WHERE tenant_id=$1 AND policy_kind='month_close'),$2,'2026-01-01',now()) RETURNING id,version`,
      [env.world.tenantA, monthCloseDefault()],
    );
    await env.rows(
      `INSERT INTO month_closes (tenant_id,row_version,calendar,month_key,first_date,end_date,state,policy_id,
         policy_version,quantities_closed_at,materiality_required)
       VALUES ($1,1,'gregorian','2027-03','2027-03-01','2027-04-01','quantities_closed',$2,$3,now(),false)`,
      [env.world.tenantA, policy.id, policy.version],
    );
    const before = await counted(A, B);
    const refused = await draft(env.world.unitA1, {
      countsInPlantTotal: true,
      effectiveFrom: C,
    }).expect(409);
    expect((refused.body as ApiError).code).toBe('MONTH_CLOSED');
    const retire = await env
      .post(`unit-plant-total-versions/${a1OffId}/retire`, {}, env.approver)
      .expect(409);
    expect((retire.body as ApiError).code).toBe('MONTH_CLOSED');
    expect(await counted(A, B)).toEqual(before);
  });
});
