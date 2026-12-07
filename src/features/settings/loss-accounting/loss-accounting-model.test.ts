import { describe, expect, it } from 'vitest';
import type { LossAccountingPolicyView } from '@/api/v2/types/loss-accounting';
import { initialLossAccountingForm, lossAccountingBody, lossAccountingErrors, lossAccountingSummary, withLossBasis } from './loss-accounting-model';

const COMPUTED: LossAccountingPolicyView = { lossBasis: 'computed', targetSource: 'plan', accountingProductId: null, stopsCrossCheck: true, identityTolerance: 0 };
const DECLARED: LossAccountingPolicyView = { ...COMPUTED, lossBasis: 'declared', targetSource: 'declared' };

describe('loss accounting form model', () => {
  it('opens on the version in force; no day start, grain or accounting unit to edit (P4: the PLA cadence owns them)', () => {
    const form = initialLossAccountingForm(COMPUTED);
    expect(form).toMatchObject({ accountingProductId: '', identityTolerance: '0' });
    for (const key of ['dayStart', 'grain', 'accountingUnitId']) expect(form).not.toHaveProperty(key);
    expect(initialLossAccountingForm({ ...DECLARED, accountingProductId: 'prod-1' }).accountingProductId).toBe('prod-1');
  });

  it('choosing Declared starts from the OT planned figure, Computed from the plan', () => {
    const declared = withLossBasis(initialLossAccountingForm(COMPUTED), 'declared');
    expect(declared.targetSource).toBe('declared');
    expect(withLossBasis(declared, 'computed').targetSource).toBe('plan');
  });

  it('declared needs a tolerance of 0 or more and nothing else', () => {
    const form = withLossBasis(initialLossAccountingForm(COMPUTED), 'declared');
    expect(lossAccountingErrors(form)).toEqual({});
    expect(lossAccountingErrors({ ...form, identityTolerance: '-1' }).identityTolerance).toBeDefined();
    expect(lossAccountingErrors({ ...form, identityTolerance: '' }).identityTolerance).toBeDefined();
    expect(lossAccountingErrors({ ...form, identityTolerance: '0.5' })).toEqual({});
  });

  it('computed accounting needs nothing declared', () => {
    expect(lossAccountingErrors({ ...initialLossAccountingForm(COMPUTED), identityTolerance: 'x' })).toEqual({});
  });

  it('the declared body carries exactly the DTO keys', () => {
    const body = lossAccountingBody({ ...initialLossAccountingForm(DECLARED), identityTolerance: '2.5', stopsCrossCheck: false }, COMPUTED);
    expect(body).toEqual({ lossBasis: 'declared', targetSource: 'declared', accountingProductId: null, stopsCrossCheck: false, identityTolerance: 2.5 });
    expect(Object.keys(body).sort()).toEqual(['accountingProductId', 'identityTolerance', 'lossBasis', 'stopsCrossCheck', 'targetSource']);
  });

  it('the declared body carries the chosen accounting product; none is sent as null', () => {
    const form = { ...initialLossAccountingForm(DECLARED), accountingProductId: 'prod-1' };
    expect(lossAccountingBody(form, COMPUTED).accountingProductId).toBe('prod-1');
    expect(lossAccountingBody({ ...form, accountingProductId: '' }, COMPUTED).accountingProductId).toBeNull();
    expect(lossAccountingErrors({ ...form, accountingProductId: '' })).toEqual({});
  });

  it('the computed body drops the declared choices and keeps the version in force for the rest', () => {
    const form = { ...initialLossAccountingForm({ ...DECLARED, stopsCrossCheck: false, accountingProductId: 'prod-1' }), lossBasis: 'computed' as const };
    expect(lossAccountingBody(form, { ...COMPUTED, stopsCrossCheck: false, identityTolerance: 1 })).toEqual({
      lossBasis: 'computed',
      targetSource: 'plan',
      accountingProductId: null,
      stopsCrossCheck: false,
      identityTolerance: 1,
    });
  });

  it('summarises a version in plain words', () => {
    expect(lossAccountingSummary(COMPUTED)).toBe('Computed from measurements and stops');
    expect(lossAccountingSummary(DECLARED)).toBe('Declared by the OT production loss event on units with a PLA cadence · target: OT planned figure');
    expect(lossAccountingSummary({ ...DECLARED, accountingProductId: 'p' }, 'HDPE film')).toMatch(/target: OT planned figure · product: HDPE film$/);
    expect(lossAccountingSummary({ ...DECLARED, targetSource: 'plan' })).toContain('target: Traverse Forge plan');
  });
});
