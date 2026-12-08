import { randomUUID } from 'crypto';
import { ActualsWorld } from './support/actuals-world';
import { signToken } from './support/test-app';
import {
  ApprovalInboxCountView,
  ApprovalInboxView,
} from '../../src/v2/approvals/approval-inbox-v2.dto';

/** The header badge's count-only read equals the inbox list it stands for, for every reader (P7 perf A). */
describe('approval inbox badge count (isolated proact_test)', () => {
  const env = new ActualsWorld();
  let superAdmin = '';

  const listed = async (token: string, query: string): Promise<number> => {
    const ids = new Set<string>();
    let cursor: string | null = null;
    do {
      const after: string = cursor
        ? `&cursor=${encodeURIComponent(cursor)}`
        : '';
      const page = (
        await env
          .get(`approval-inbox?limit=100${query}${after}`, token)
          .expect(200)
      ).body as ApprovalInboxView;
      page.items.forEach((item) => ids.add(`${item.kind}:${item.id}`));
      cursor = page.nextCursor;
    } while (cursor);
    return ids.size;
  };
  const counted = async (token: string, query: string): Promise<number> =>
    (
      (
        await env
          .get(`approval-inbox/count?${query.slice(1)}`, token)
          .expect(200)
      ).body as ApprovalInboxCountView
    ).count;

  beforeAll(async () => {
    await env.start();
    const actor = randomUUID();
    await env.rows(
      "INSERT INTO users (id,name,email,password_hash,role,tenant_id) VALUES ($1,'Badge SuperAdmin',$2,'x','SuperAdmin',$3)",
      [actor, actor + '@test.local', env.world.tenantA],
    );
    superAdmin = signToken(env.app, {
      userId: actor,
      tenantId: env.world.tenantA,
      role: 'SuperAdmin',
    });
    for (const unitId of [env.world.unitA1, env.world.unitA2])
      await env
        .post(
          'profiles',
          {
            unitId,
            productId: env.products.p1,
            operatingMode: 'badge-count',
            quantityUom: 't',
            rateTimebase: 'h',
            effectiveFrom: '2027-01-01T00:00:00Z',
          },
          env.admin,
        )
        .expect(201);
  });
  afterAll(() => env.stop());

  it('matches the list for every reader, with and without the decidable rule', async () => {
    const unitApprover = await env.unitUser(env.world.unitA1);
    const viewer = await env.unitUser(env.world.unitA1, 'viewer');
    const readers = [
      superAdmin,
      env.admin,
      env.approver,
      env.financeApprover,
      unitApprover,
      viewer,
      env.adminB,
    ];
    for (const token of readers)
      for (const query of ['', '&decidable=true', '&kind=profile']) {
        const expected = await listed(token, query);
        expect({ query, count: await counted(token, query) }).toEqual({
          query,
          count: expected,
        });
      }
    expect(await counted(superAdmin, '&decidable=true')).toBeGreaterThan(0);
    expect(await counted(env.adminB, '')).toBe(0);
    expect(await counted(viewer, '')).toBe(0);
  });

  it('refuses an unknown kind and any undeclared parameter', async () => {
    await env.get('approval-inbox/count?kind=nope', superAdmin).expect(400);
    // an undeclared parameter is a validation failure: 422 on /api/v2 (as `approval-inbox?limit=101`)
    const undeclared = await env
      .get('approval-inbox/count?limit=5', superAdmin)
      .expect(422);
    expect((undeclared.body as { code: string }).code).toBe(
      'VALIDATION_FAILED',
    );
  });
});
