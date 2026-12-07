import { readFileSync } from 'fs';
import { resolve } from 'path';
import { EXT1_CADENCE } from '../../test/fixtures/cadence/hdpe-cadence';
import {
  legacyLossBasis,
  LOSS_ACCOUNTING_DEFAULT,
  newPolicyBody,
  parseLossAccounting,
  policyForBasis,
  runLossBasis,
  unitLossBasis,
} from './loss-accounting-policy';
import { PolicyBodyError } from './policy-body-error';

describe('parseLossAccounting', () => {
  it('the default equals the contracts default', () => {
    const doc = JSON.parse(
      readFileSync(
        resolve(
          __dirname,
          '../../../../contracts/policies/defaults/loss_accounting.default.json',
        ),
        'utf8',
      ),
    ) as { body: unknown };
    expect(newPolicyBody(LOSS_ACCOUNTING_DEFAULT)).toEqual(doc.body);
  });

  it('parses the default unchanged and fills an empty body from it', () => {
    expect(parseLossAccounting(newPolicyBody(LOSS_ACCOUNTING_DEFAULT))).toEqual(
      LOSS_ACCOUNTING_DEFAULT,
    );
    expect(parseLossAccounting({})).toEqual(LOSS_ACCOUNTING_DEFAULT);
  });

  it('accepts a declared body', () => {
    const declared = {
      ...LOSS_ACCOUNTING_DEFAULT,
      lossBasis: 'declared',
      targetSource: 'declared',
      accountingProductId: '6f89655d-1c2b-4d3e-8f4a-5b6c7d8e9f01',
      identityTolerance: 0.5,
    };
    expect(parseLossAccounting(newPolicyBody(declared as never))).toEqual(
      declared,
    );
  });

  it('normalises targetSource to plan when the basis is computed', () => {
    const parsed = parseLossAccounting({
      ...newPolicyBody(LOSS_ACCOUNTING_DEFAULT),
      lossBasis: 'computed',
      targetSource: 'declared',
    });
    expect(parsed.targetSource).toBe('plan');
  });

  it.each([
    ['unknown field', { extra: 1 }],
    ['negative tolerance', { identityTolerance: -1 }],
    ['non-numeric tolerance', { identityTolerance: '1' }],
    ['bad accountingUnitId', { accountingUnitId: 'unit-1' }],
    ['bad accountingProductId', { accountingProductId: 'HD5502' }],
    ['numeric accountingProductId', { accountingProductId: 7 }],
    ['bad lossBasis', { lossBasis: 'guess' }],
    ['bad targetSource', { targetSource: 'ot' }],
    ['non-boolean stopsCrossCheck', { stopsCrossCheck: 'yes' }],
  ])('rejects %s', (_label, patch) => {
    expect(() =>
      parseLossAccounting({
        ...newPolicyBody(LOSS_ACCOUNTING_DEFAULT),
        ...patch,
      }),
    ).toThrow(PolicyBodyError);
  });

  it('defaults accountingProductId to null and keeps a stored body without it valid', () => {
    const older: Record<string, unknown> = {
      ...newPolicyBody(LOSS_ACCOUNTING_DEFAULT),
    };
    delete older.accountingProductId;
    expect(parseLossAccounting(older).accountingProductId).toBeNull();
  });

  it('reads a stored v3 body with dayStart 00:00 and drops the field (Task 1.5: the calendar version owns the day start)', () => {
    const parsed = parseLossAccounting({
      grain: 'day',
      dayStart: '00:00',
      lossBasis: 'declared',
      targetSource: 'declared',
    });
    expect(parsed).not.toHaveProperty('dayStart');
    expect(parsed).toMatchObject({ lossBasis: 'declared' });
    expect(LOSS_ACCOUNTING_DEFAULT).not.toHaveProperty('dayStart');
  });

  it('rejects a body that is not an object', () => {
    expect(() => parseLossAccounting(null)).toThrow(PolicyBodyError);
    expect(() => parseLossAccounting([])).toThrow(PolicyBodyError);
  });
});

const EXT1 = '0b5f7a52-8f0a-4a3e-9d55-3a6c2b3f1a10';
const POLY1 = '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';

describe('loss accounting per unit (P4 4.2b, F07)', () => {
  it('reads a stored v3 body: grain and dayStart dropped, accountingUnitId kept as legacy only', () => {
    const p = parseLossAccounting({
      grain: 'day',
      dayStart: '00:00',
      lossBasis: 'declared',
      targetSource: 'declared',
      accountingUnitId: EXT1,
    });
    expect(p).toMatchObject({
      lossBasis: 'declared',
      legacyAccountingUnitId: EXT1,
    });
    expect(p).not.toHaveProperty('grain');
    expect(newPolicyBody(p)).not.toHaveProperty('accountingUnitId');
    expect(newPolicyBody(p)).not.toHaveProperty('legacyAccountingUnitId');
  });

  it('a unit is declared only with a cadence row (F07): no row → computed, also under a plant-wide declared version', () => {
    const declared = { lossBasis: 'declared' as const };
    expect([
      unitLossBasis(declared, EXT1_CADENCE[0]),
      unitLossBasis(declared, null),
      unitLossBasis({ lossBasis: 'computed' }, EXT1_CADENCE[0]),
    ]).toEqual(['declared', 'computed', 'computed']);
  });

  it('a run without a recorded basis reads the legacy accounting-unit rule; a recorded basis wins', () => {
    const v3 = parseLossAccounting({
      lossBasis: 'declared',
      targetSource: 'declared',
      accountingUnitId: EXT1,
    });
    expect([
      runLossBasis({ lossBasis: null }, v3, EXT1),
      runLossBasis({ lossBasis: null }, v3, POLY1),
      runLossBasis({ lossBasis: 'computed' }, v3, EXT1),
      legacyLossBasis({ ...v3, legacyAccountingUnitId: null }, POLY1),
    ]).toEqual(['declared', 'computed', 'computed', 'declared']);
  });

  it('a computed basis reads the plan target', () => {
    const v3 = parseLossAccounting({
      lossBasis: 'declared',
      targetSource: 'declared',
    });
    expect(policyForBasis(v3, 'computed')).toMatchObject({
      lossBasis: 'computed',
      targetSource: 'plan',
    });
    expect(policyForBasis(v3, 'declared')).toBe(v3);
  });
});
