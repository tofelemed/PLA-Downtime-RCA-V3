import { ProfileBody, ProfileWorld, ratesOf } from './support/profile-world';

interface ApprovedBody extends ProfileBody {
  carriedRates: Array<{ kind: string; rateId: string }>;
}

interface RateRow {
  rate_kind: string;
  rate: number;
  state: string;
  effective_from: Date;
  effective_to: Date | null;
  approved_by: string | null;
  approved_at: Date | null;
  created_by: string | null;
}

/** 31 Oct 2026 00:00 Tehran, and 10 Nov 06:00 Tehran (the Day shift start). */
const V1_FROM = '2026-10-30T20:30:00Z';
const V2_FROM = '2026-11-10T02:30:00Z';
/** 1 Dec 2026 00:00 Tehran: an approved planning rate change on v1 */
const DEC1 = '2026-11-30T20:30:00Z';

/**
 * P7 7.3a (P07, D-P7-3): approving a superseding profile version carries the predecessor's approved rates and
 * valuation rates in force at its start, for the kinds it does not have. Unit A1 / product P1 stand for
 * Extruder1 / HD5502: v1 from 31 Oct with planning 28, sustained 28 t/h and contribution margin 150 USD/t.
 */
describe('a superseding profile version keeps the rates (7.3a, P07)', () => {
  const env = new ProfileWorld();
  let v1: ProfileBody;

  const ratesOfProfile = (profileId: string) =>
    env.rows<RateRow>(
      `SELECT rate_kind, rate::float8 AS rate, state, effective_from, effective_to, approved_by, approved_at, created_by
         FROM unit_product_rates WHERE profile_id = $1 ORDER BY rate_kind`,
      [profileId],
    );
  const marginsOf = (profileId: string) =>
    env.rows<{ value: number; state: string; effective_from: Date }>(
      `SELECT value::float8 AS value, state, effective_from FROM valuation_rates WHERE profile_id = $1 AND basis = 'contribution_margin'`,
      [profileId],
    );
  const draftV2 = async (unitId = env.world.unitA1): Promise<ProfileBody> =>
    env.profile({ unitId, effectiveFrom: V2_FROM }, false);
  const approve = async (profile: ProfileBody, supersede: boolean) =>
    (
      await env
        .post(`profiles/${profile.id}/approve`, { supersede }, env.approver)
        .expect(200)
    ).body as ApprovedBody;

  async function seedV1(unitId: string): Promise<ProfileBody> {
    // the rates are drafted before the profile is approved (B6), then approved
    const draft = await env.profile({ unitId, effectiveFrom: V1_FROM }, false);
    const drafted: string[] = [];
    for (const rateKind of ['planning', 'sustained']) {
      const rate = await env.rate(
        draft.id,
        { rateKind, rate: '28', effectiveFrom: V1_FROM },
        null,
      );
      drafted.push(rate.id);
    }
    const profile = await approve(draft, false);
    for (const rateId of drafted) {
      await env.post(`rates/${rateId}/approve`, {}, env.approver).expect(200);
    }
    const margin = (
      await env
        .post(
          'valuation-rates',
          {
            profileId: profile.id,
            basis: 'contribution_margin',
            value: '150',
            currency: 'USD',
            effectiveFrom: V1_FROM,
          },
          env.finance,
        )
        .expect(201)
    ).body as { id: string };
    await env
      .post(`valuation-rates/${margin.id}/approve`, {}, env.financeApprover)
      .expect(200);
    return profile;
  }

  beforeAll(async () => {
    await env.start();
    v1 = await seedV1(env.world.unitA1);
  });
  afterAll(() => env.stop());

  it('approving v2 with supersede from 10 Nov 06:00 Tehran carries the three rates; 10 Nov resolves 28 t/h (P07)', async () => {
    const v2 = await draftV2();
    const res = await approve(v2, true);
    expect(res.carriedRates.map((c) => c.kind).sort()).toEqual([
      'contribution_margin',
      'planning',
      'sustained',
    ]);
    expect(await ratesOfProfile(v2.id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rate_kind: 'planning',
          rate: 28,
          state: 'approved',
          effective_from: new Date(V2_FROM),
          effective_to: null,
        }),
      ]),
    );
    expect(await marginsOf(v2.id)).toEqual([
      expect.objectContaining({
        value: 150,
        state: 'approved',
        effective_from: new Date(V2_FROM),
      }),
    ]);
    const resolved = await env
      .get(
        `profiles/resolve?unitId=${env.world.unitA1}&productId=${env.products.p1}&at=${V2_FROM}`,
      )
      .expect(200);
    expect((resolved.body as { profile: ProfileBody }).profile.id).toBe(v2.id);
    expect(Number(ratesOf(resolved).planning.rate)).toBe(28);
    expect((await ratesOfProfile(v1.id)).length).toBe(2);
  });

  it('a carried rate keeps the source creator, approver and approval time; creator is not the approver (P7 review M5)', async () => {
    const [v2] = await env.rows<{ id: string }>(
      `SELECT id FROM production_profiles WHERE unit_id = $1 AND state = 'approved' AND effective_from = $2`,
      [env.world.unitA1, V2_FROM],
    );
    const planningOf = async (profileId: string) =>
      (await ratesOfProfile(profileId)).find((r) => r.rate_kind === 'planning');
    const source = await planningOf(v1.id);
    const carried = await planningOf(v2.id);
    expect(source?.approved_by).not.toBeNull();
    expect(carried).toMatchObject({
      created_by: source?.created_by,
      approved_by: source?.approved_by,
      approved_at: source?.approved_at,
    });
    expect(carried?.created_by).not.toBe(carried?.approved_by);
  });

  it('a planning rate drafted on v2 (30 t/h) is kept; only sustained and margin are carried', async () => {
    await seedV1(env.world.unitA2);
    const v2 = await draftV2(env.world.unitA2);
    await env.rate(
      v2.id,
      { rateKind: 'planning', rate: '30', effectiveFrom: V2_FROM },
      null,
    );
    const res = await approve(v2, true);
    expect(res.carriedRates.map((c) => c.kind).sort()).toEqual([
      'contribution_margin',
      'sustained',
    ]);
    const planning = (await ratesOfProfile(v2.id)).filter(
      (r) => r.rate_kind === 'planning',
    );
    expect(planning).toEqual([
      expect.objectContaining({ rate: 30, state: 'draft' }),
    ]);
  });

  it('an approved planning change from 1 Dec on v1 is carried too: 28 t/h to 1 Dec, then 32 t/h (P7 review M6)', async () => {
    const product = { unitId: env.world.unitA1, productId: env.products.p2 };
    const old = await env.profile({ ...product, effectiveFrom: V1_FROM });
    await env.rate(old.id, {
      rateKind: 'planning',
      rate: '28',
      effectiveFrom: V1_FROM,
      effectiveTo: DEC1,
    });
    await env.rate(old.id, {
      rateKind: 'planning',
      rate: '32',
      effectiveFrom: DEC1,
    });
    const next = await env.profile(
      { ...product, effectiveFrom: V2_FROM },
      false,
    );
    const res = await approve(next, true);
    expect(res.carriedRates.map((c) => c.kind)).toEqual([
      'planning',
      'planning',
    ]);
    const planning = await env.rows<{
      rate: number;
      effective_from: Date;
      effective_to: Date | null;
    }>(
      `SELECT rate::float8 AS rate, effective_from, effective_to FROM unit_product_rates
        WHERE profile_id = $1 AND rate_kind = 'planning' AND state = 'approved' ORDER BY effective_from`,
      [next.id],
    );
    expect(planning).toEqual([
      {
        rate: 28,
        effective_from: new Date(V2_FROM),
        effective_to: new Date(DEC1),
      },
      { rate: 32, effective_from: new Date(DEC1), effective_to: null },
    ]);
  });

  it('approving without supersede carries nothing', async () => {
    const lone = await env.profile(
      { unitId: env.world.unitA3, effectiveFrom: V2_FROM },
      false,
    );
    // its own draft planning rate lets it be approved (B6); nothing else is carried in
    await env.draftPlanningRate(lone.id, V2_FROM);
    expect((await approve(lone, false)).carriedRates).toEqual([]);
    expect(
      (await ratesOfProfile(lone.id)).map((row) => [row.rate_kind, row.state]),
    ).toEqual([['planning', 'draft']]);
  });
});
