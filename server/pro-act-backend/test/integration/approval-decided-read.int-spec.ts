import { randomUUID } from 'crypto';
import { seedApprovalMonths } from './support/approval-months';
import { A, B, ActualsWorld } from './support/actuals-world';
import { signToken } from './support/test-app';
import { ApprovalItemView } from '../../src/v2/approvals/approval-inbox-v2.dto';
import { NotFoundException } from '@nestjs/common';
import {
  anonymousContext,
  RequestContext,
} from '../../src/common/context/request-context';
import {
  APPROVAL_DEFINITIONS,
  ApprovalInboxService,
} from '../../src/v2/approvals/approval-inbox.service';

/**
 * Page 42 Ask 42.1 (owner D22): the approval record read answers a decided or withdrawn record with its outcome
 * (who decided, when, how, why, the self-decision flag), under the same role and unit scope as the pending read.
 * Isolated proact_test only.
 */
describe('decided approval records (isolated proact_test)', () => {
  const env = new ActualsWorld();
  let superAdmin = '';
  let actor = '';
  const item = async (path: string, token = superAdmin) =>
    (await env.get(`approval-inbox/${path}`, token).expect(200))
      .body as ApprovalItemView;
  const draftProfile = async (
    unitId: string,
    mode: string,
    token = superAdmin,
  ) =>
    (
      (
        await env
          .post(
            'profiles',
            {
              unitId,
              productId: env.products.p1,
              operatingMode: mode,
              quantityUom: 't',
              rateTimebase: 'h',
              effectiveFrom: '2027-01-01T00:00:00Z',
            },
            token,
          )
          .expect(201)
      ).body as { id: string }
    ).id;
  /** a draft profile with its draft planning rate, so it can be approved (B6) */
  const profile = async (unitId: string, mode: string, token = superAdmin) => {
    const id = await draftProfile(unitId, mode, token);
    await env.draftPlanningRate(id, '2027-01-01T00:00:00Z', token);
    return id;
  };
  beforeAll(async () => {
    await env.start();
    actor = randomUUID();
    await env.rows(
      "INSERT INTO users (id,name,email,password_hash,role,tenant_id) VALUES ($1,'Decided SuperAdmin',$2,'x','SuperAdmin',$3)",
      [actor, actor + '@test.local', env.world.tenantA],
    );
    superAdmin = signToken(env.app, {
      userId: actor,
      tenantId: env.world.tenantA,
      role: 'SuperAdmin',
    });
  });
  afterAll(() => env.stop());

  it('runs the decided read of every workflow and answers an unknown record with 404, never a failure', async () => {
    // 27 since page 53's rate-import workflow (owner D24, 53.2); 26 since USD only removed the FX rate workflow
    // (P2 2.4a); 33 since P6 gives each of the 7 plant rules a workflow; 34 since P4 4.2a's per-unit cadence
    // requests; 35 since P5 I7's "counts in plant total" versions; 34 since P8 8.1b removed the source status mappings
    expect(APPROVAL_DEFINITIONS).toHaveLength(34);
    const service = env.app.get(ApprovalInboxService);
    const context: RequestContext = {
      ...anonymousContext('decided-read'),
      userId: actor,
      tenantId: env.world.tenantA,
      isSuperAdmin: true,
      roles: ['SuperAdmin'],
    };
    const answers: Record<string, string> = {};
    for (const definition of APPROVAL_DEFINITIONS)
      answers[definition.kind] = await service
        .get(context, definition.kind, randomUUID())
        .then(
          () => 'found',
          (error: unknown) =>
            error instanceof NotFoundException ? 'not found' : String(error),
        );
    expect(answers).toEqual(
      Object.fromEntries(
        APPROVAL_DEFINITIONS.map((definition) => [
          definition.kind,
          'not found',
        ]),
      ),
    );
  });

  it('versions: an approval reads as approved, with the approver, time and no decision left; outside the unit stays 404', async () => {
    const manager = await env.unitUser(env.world.unitA1, 'manager_approver');
    const outsider = await env.unitUser(env.world.unitA2, 'manager_approver');
    const id = await profile(env.world.unitA1, 'decided-by-admin', manager);
    expect((await item(`profile/${id}`, manager)).outcome).toBeNull();
    await env.post(`profiles/${id}/approve`, {}, superAdmin).expect(200);
    const decided = await item(`profile/${id}`, manager);
    expect(decided.outcome).toMatchObject({
      decision: 'approved',
      decidedBy: actor,
      decidedByName: 'Decided SuperAdmin',
      reason: null,
      selfDecided: false,
    });
    expect(Date.parse(decided.outcome?.decidedAt ?? '')).not.toBeNaN();
    expect(decided).toMatchObject({
      actions: [],
      canDecide: false,
      decisionBlockedReason: null,
    });
    await env.get(`approval-inbox/profile/${id}`, outsider).expect(404);
    await env.get(`approval-inbox/profile/${id}/changes`, manager).expect(200);
    const list = (
      await env.get('approval-inbox?limit=100', manager).expect(200)
    ).body as { items: ApprovalItemView[] };
    expect(list.items.some((row) => row.id === id)).toBe(false);
    expect(list.items.every((row) => row.outcome === null)).toBe(true);
  });

  it('versions: a SuperAdmin approving its own draft is flagged; a retired draft reads as retired, not self-decided', async () => {
    const own = await profile(env.world.unitA1, 'own-admin-draft');
    await env.post(`profiles/${own}/approve`, {}, superAdmin).expect(200);
    expect((await item(`profile/${own}`)).outcome).toMatchObject({
      decision: 'approved',
      selfDecided: true,
    });
    const manager = await env.unitUser(env.world.unitA1, 'manager_approver');
    const draft = await profile(env.world.unitA1, 'retired-by-author', manager);
    await env.post(`profiles/${draft}/retire`, {}, manager).expect(200);
    expect((await item(`profile/${draft}`, manager)).outcome).toMatchObject({
      decision: 'retired',
      selfDecided: false,
    });
  });

  it('proposals: a rejected disposition reads with its reason, to its approval role only', async () => {
    const disposition = await env
      .post(
        'lot-dispositions',
        {
          unitId: env.world.unitA1,
          productId: env.products.p1,
          lotCode: 'DECIDED-LOT',
          dispositionClass: 'scrap',
          quantity: '1',
          uom: 't',
          productionStart: A,
          productionEnd: B,
          labReleasedAt: B,
          evidenceRef: 'LIMS-DECIDED',
        },
        superAdmin,
      )
      .expect(201);
    const id = (disposition.body as { id: string }).id;
    const quality = await env.unitUser(env.world.unitA1, 'quality_approver');
    await env
      .post(
        `lot-dispositions/${id}/reject`,
        { reason: 'Missing certificate' },
        quality,
      )
      .expect(200);
    expect((await item(`disposition/${id}`, quality)).outcome).toMatchObject({
      decision: 'rejected',
      reason: 'Missing certificate',
      selfDecided: false,
    });
    const manager = await env.unitUser(env.world.unitA1, 'manager_approver');
    await env.get(`approval-inbox/disposition/${id}`, manager).expect(404);
  });

  it('plans: an approved plan version reads as approved by its approver', async () => {
    const plan = await env.approvedPlan(env.world.unitA2);
    const [version] = await env.rows<{ id: string }>(
      'SELECT id FROM plan_versions WHERE plan_id = $1 AND version = 1',
      [plan.id],
    );
    const decided = await item(`plan/${version.id}`);
    expect(decided.outcome).toMatchObject({
      decision: 'approved',
      selfDecided: false,
    });
    expect(decided.outcome?.decidedBy).toBeTruthy();
  });

  it('month steps: a reviewed materiality and a locked month read as decided; the closer reviewing is flagged', async () => {
    await seedApprovalMonths(env, actor);
    const [january] = await env.rows<{ id: string }>(
      "SELECT id FROM month_closes WHERE tenant_id = $1 AND month_key = '2027-01'",
      [env.world.tenantA],
    );
    await env.rows(
      'UPDATE month_closes SET materiality_reviewed_by = $2, materiality_reviewed_at = now() WHERE id = $1',
      [january.id, actor],
    );
    expect(
      (await item(`month-materiality/${january.id}`)).outcome,
    ).toMatchObject({
      decision: 'reviewed',
      decidedBy: actor,
      selfDecided: true,
    });
    const [march] = await env.rows<{ id: string }>(
      "SELECT id FROM month_closes WHERE tenant_id = $1 AND month_key = '2027-03'",
      [env.world.tenantA],
    );
    const locker = randomUUID();
    await env.rows(
      "UPDATE month_closes SET state = 'locked', locked_by = $2, locked_at = now() WHERE id = $1",
      [march.id, locker],
    );
    expect(
      (await item(`month-lock/${march.id}`, env.financeApprover)).outcome,
    ).toMatchObject({
      decision: 'locked',
      decidedBy: locker,
      decidedByName: null,
      selfDecided: false,
    });
    await env
      .get(`approval-inbox/month-lock/${march.id}`, env.approver)
      .expect(404);
  });
});
