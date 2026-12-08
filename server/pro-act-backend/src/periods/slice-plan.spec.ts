import {
  HD5502,
  tehran,
  TRAIN_B,
} from '../../test/fixtures/support/hdpe-engine';
import { BaselinePlanRow, planSlices, ProfileRow } from './slice-plan';

const t = (hhmm: string) => new Date(`2027-03-01T${hhmm}:00Z`);
const period = { unitId: 'u1', utcStart: t('02:30'), utcEnd: t('10:30') };

const profile = (overrides: Partial<ProfileRow> = {}): ProfileRow => ({
  id: 'prof-1',
  unitId: 'u1',
  productId: 'p1',
  quantityUom: 't',
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  effectiveTo: null,
  actualsPolicyId: null,
  operatingMode: 'normal',
  ...overrides,
});

const planRow = (
  overrides: Partial<BaselinePlanRow> = {},
): BaselinePlanRow => ({
  planPeriodId: 'pp-1',
  planVersionId: 'pv-1',
  unitId: 'u1',
  productId: 'p2',
  profileId: null,
  quantityUom: 't',
  utcStart: t('02:30'),
  utcEnd: t('10:30'),
  campaignFrom: null,
  campaignTo: null,
  ...overrides,
});

describe('planSlices (plan 2.4, §3.1)', () => {
  it('takes the accounting-baseline plan periods first', () => {
    const plan = planSlices(
      period,
      [planRow()],
      [profile(), profile({ id: 'prof-2', productId: 'p2' })],
    );
    expect(plan.planVersionId).toBe('pv-1');
    expect(plan.slices).toEqual([
      expect.objectContaining({
        productId: 'p2',
        profileId: 'prof-2',
        planPeriodId: 'pp-1',
        source: 'plan',
      }),
    ]);
  });

  it('concurrent products: one slice per product over the same window', () => {
    const plan = planSlices(
      period,
      [planRow(), planRow({ planPeriodId: 'pp-2', productId: 'p3' })],
      [],
    );
    expect(plan.slices.map((s) => s.productId)).toEqual(['p2', 'p3']);
    expect(new Set(plan.slices.map((s) => s.windowFrom.getTime())).size).toBe(
      1,
    );
  });

  it('without a plan the single approved profile gives the default product', () => {
    const plan = planSlices(period, [], [profile()]);
    expect(plan.slices).toEqual([
      expect.objectContaining({ productId: 'p1', source: 'profile_default' }),
    ]);
  });

  it('several default candidates or none leave the period without slices and say why', () => {
    expect(
      planSlices(period, [], [profile(), profile({ id: 'x', productId: 'p9' })])
        .warnings[0].code,
    ).toBe('ambiguous_default_product');
    expect(planSlices(period, [], []).warnings[0].code).toBe('no_profile');
  });
});

/** P08 (7.3b, D-P7-3): the default product comes from any approved operating mode; `normal` wins within a product. */
describe('planSlices — operating modes (P08)', () => {
  const DAY = {
    unitId: 'u1',
    utcStart: tehran('06:00'),
    utcEnd: tehran('18:00'),
  };
  const campaign = profile({
    id: 'prof-campaign',
    productId: HD5502,
    operatingMode: 'campaign',
  });
  const normal = profile({ id: 'prof-normal', productId: HD5502 });
  const startUp = profile({
    id: 'prof-startup',
    productId: HD5502,
    operatingMode: 'start_up',
  });

  it('a unit with only a campaign-mode HD5502 profile gets an HD5502 default slice', () => {
    expect(planSlices(DAY, [], [campaign]).slices[0]).toMatchObject({
      productId: HD5502,
      profileId: 'prof-campaign',
      source: 'profile_default',
    });
  });

  it('normal and campaign for HD5502: the normal profile', () => {
    const plan = planSlices(DAY, [], [campaign, normal]);
    expect(plan.warnings).toEqual([]);
    expect(plan.slices[0]).toMatchObject({
      productId: HD5502,
      profileId: 'prof-normal',
    });
  });

  it('campaign and start-up for HD5502, no normal: ambiguous_operating_mode', () => {
    const plan = planSlices(DAY, [], [campaign, startUp]);
    expect(plan.slices).toEqual([]);
    expect(plan.warnings[0]).toMatchObject({
      code: 'ambiguous_operating_mode',
      detail: { productId: HD5502, operatingModes: ['campaign', 'start_up'] },
    });
  });

  it('two products in any modes stay ambiguous_default_product', () => {
    const other = profile({
      id: 'prof-b',
      productId: TRAIN_B,
      operatingMode: 'campaign',
    });
    expect(planSlices(DAY, [], [campaign, other]).warnings[0].code).toBe(
      'ambiguous_default_product',
    );
  });

  it('plan rows without a profile id still take the normal profile when several modes exist', () => {
    const row = planRow({
      productId: HD5502,
      utcStart: DAY.utcStart,
      utcEnd: DAY.utcEnd,
    });
    expect(planSlices(DAY, [row], [campaign, normal]).slices[0]).toMatchObject({
      source: 'plan',
      profileId: 'prof-normal',
    });
  });

  it('an evidence slice of HD5502 (P5 5.3b) with normal and campaign profiles takes the normal one', () => {
    const row = planRow({
      productId: TRAIN_B,
      utcStart: DAY.utcStart,
      utcEnd: DAY.utcEnd,
    });
    const evidence = [
      {
        at: tehran('08:00'),
        productId: HD5502,
        source: 'grade_transition' as const,
        eventId: 'GC',
      },
    ];
    const plan = planSlices(DAY, [row], [campaign, normal], evidence);
    const slice = plan.slices.find((s) => s.productId === HD5502);
    expect(slice).toMatchObject({ profileId: 'prof-normal' });
  });
});
