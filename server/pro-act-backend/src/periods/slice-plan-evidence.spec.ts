import {
  HD5502,
  tehran,
  TRAIN_B,
} from '../../test/fixtures/support/hdpe-engine';
import { ProductEvidence } from './product-evidence';
import { BaselinePlanRow, planSlices, ProfileRow } from './slice-plan';
import { planDeclaredSlice } from './slice-plan-declared';

const DAY = {
  unitId: 'ext1',
  utcStart: tehran('06:00'),
  utcEnd: tehran('18:00'),
};
const NIGHT_2NOV = {
  unitId: 'ext1',
  utcStart: new Date('2026-11-02T14:30:00Z'),
  utcEnd: new Date('2026-11-03T02:30:00Z'),
};

const profile = (productId: string, id: string): ProfileRow => ({
  id,
  unitId: 'ext1',
  productId,
  quantityUom: 't',
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  effectiveTo: null,
  actualsPolicyId: null,
  operatingMode: 'normal',
});
const PROFILES = [
  profile(HD5502, 'prof-hd5502'),
  profile(TRAIN_B, 'prof-train-b'),
];

const planRow = (
  productId: string,
  window: { utcStart: Date; utcEnd: Date },
): BaselinePlanRow => ({
  planPeriodId: `pp-${productId}`,
  planVersionId: 'pv-1',
  unitId: 'ext1',
  productId,
  profileId: null,
  quantityUom: 't',
  utcStart: window.utcStart,
  utcEnd: window.utcEnd,
  campaignFrom: null,
  campaignTo: null,
});

const change = (hhmm: string): ProductEvidence => ({
  at: tehran(hhmm),
  productId: TRAIN_B,
  source: 'grade_transition',
  eventId: 'GC',
});
const codes = (plan: { warnings: Array<{ code: string }> }) =>
  plan.warnings.map((w) => w.code);

/** 5.3b (P03): evidence of the running product cuts the slices of a period. */
describe('planSlices with product evidence', () => {
  it('an HD5502→TRAIN-B change at 10:00 splits the slices; TRAIN-B profile after 10:00 (P03)', () => {
    const plan = planSlices(DAY, [planRow(HD5502, DAY)], PROFILES, [
      change('10:00'),
    ]);
    expect(
      plan.slices.map((s) => [
        s.productId,
        s.windowFrom.toISOString(),
        s.windowTo.toISOString(),
        s.source,
      ]),
    ).toEqual([
      [HD5502, '2026-11-03T02:30:00.000Z', '2026-11-03T06:30:00.000Z', 'plan'],
      [
        TRAIN_B,
        '2026-11-03T06:30:00.000Z',
        '2026-11-03T14:30:00.000Z',
        'evidence_transition',
      ],
    ]);
    expect(plan.slices[1].profileId).toBe('prof-train-b');
    expect(plan.slices[1].planPeriodId).toBe(`pp-${HD5502}`);
    expect(codes(plan)).toContain('running_product_differs_from_plan');
  });

  it('review focus 4: a change 05:00–07:00 across the shift start — the Day period starts on TRAIN-B', () => {
    const plan = planSlices(DAY, [planRow(HD5502, DAY)], PROFILES, [
      change('05:00'),
    ]);
    expect(plan.slices.map((s) => s.productId)).toEqual([TRAIN_B]);
  });

  it('review focus 4: the Night period of 2 Nov is cut at 05:00 (01:30Z) by the same change (T3b.3)', () => {
    const plan = planSlices(
      NIGHT_2NOV,
      [planRow(HD5502, NIGHT_2NOV)],
      PROFILES,
      [change('05:00')],
    );
    expect(
      plan.slices.map((s) => [
        s.productId,
        s.windowFrom.toISOString(),
        s.windowTo.toISOString(),
      ]),
    ).toEqual([
      [HD5502, '2026-11-02T14:30:00.000Z', '2026-11-03T01:30:00.000Z'],
      [TRAIN_B, '2026-11-03T01:30:00.000Z', '2026-11-03T02:30:00.000Z'],
    ]);
  });

  it('a running product with its own plan leaf takes that leaf, no warning', () => {
    const plan = planSlices(
      DAY,
      [planRow(HD5502, DAY), planRow(TRAIN_B, DAY)],
      PROFILES,
      [change('05:00')],
    );
    expect(
      plan.slices.map((s) => [s.productId, s.planPeriodId, s.source]),
    ).toEqual([[TRAIN_B, `pp-${TRAIN_B}`, 'plan']]);
    expect(codes(plan)).not.toContain('running_product_differs_from_plan');
  });

  it('an evidence product without a profile keeps the slice and warns no_profile', () => {
    const plan = planSlices(
      DAY,
      [planRow(HD5502, DAY)],
      [PROFILES[0]],
      [change('10:00')],
    );
    expect(plan.slices[1]).toMatchObject({
      productId: TRAIN_B,
      profileId: null,
    });
    expect(codes(plan)).toContain('no_profile');
  });

  it('without evidence the plan slices are unchanged', () => {
    const plan = planSlices(DAY, [planRow(HD5502, DAY)], PROFILES, []);
    expect(plan.slices.map((s) => s.source)).toEqual(['plan']);
  });
});

describe('planDeclaredSlice with a declared payload product', () => {
  it('a declared payload product wins over the plan for the whole period', () => {
    const payload: ProductEvidence = {
      at: DAY.utcStart,
      productId: TRAIN_B,
      source: 'declared_payload',
      eventId: 'PLA',
    };
    const plan = planDeclaredSlice(
      DAY,
      [planRow(HD5502, DAY)],
      PROFILES,
      null,
      [payload],
    );
    expect(
      plan.slices.map((s) => [
        s.productId,
        s.source,
        s.profileId,
        s.planPeriodId,
      ]),
    ).toEqual([[TRAIN_B, 'evidence_declared', 'prof-train-b', `pp-${HD5502}`]]);
    expect(codes(plan)).toContain('running_product_differs_from_plan');
  });

  it('a payload of the planned product keeps the plan slice', () => {
    const payload: ProductEvidence = {
      at: DAY.utcStart,
      productId: HD5502,
      source: 'declared_payload',
      eventId: 'PLA',
    };
    const plan = planDeclaredSlice(
      DAY,
      [planRow(HD5502, DAY)],
      PROFILES,
      null,
      [payload],
    );
    expect(plan.slices.map((s) => s.source)).toEqual(['plan']);
  });
});
