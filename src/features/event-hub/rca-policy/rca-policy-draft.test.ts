import { describe, expect, it } from 'vitest';
import { draftErrors, draftOf, inputOf, type RcaPolicyDraft } from './rca-policy-draft';
import { DEMO_V2, HDPE_V2 } from './rca-policy-test-fixtures';

const draft = (patch: Partial<RcaPolicyDraft> = {}): RcaPolicyDraft => ({ ...draftOf(HDPE_V2), ...patch });

describe('page 32: a message per trigger field (ruling 13), from the same checks as the request', () => {
  it('the version in force has no message and makes a request', () => {
    expect(draftErrors(draft())).toEqual({});
    expect(draftErrors({ ...draftOf(DEMO_V2) })).toEqual({});
    expect(inputOf(draft(), null)).not.toBeNull();
  });

  it.each([
    ['durationMinutes', '-1', 'Enter a whole number of minutes, 0 or more'],
    ['durationMinutes', '1.5', 'Enter a whole number of minutes, 0 or more'],
    ['repeatCount', '0', 'Enter a whole number of 1 or more'],
    ['repeatWindowDays', '0', 'Enter a whole number of 1 or more'],
    ['lostQuantityPercent', '0', 'Enter a share above 0, up to 100 %'],
    ['lostQuantityPercent', '101', 'Enter a share above 0, up to 100 %'],
    ['criticalFactor', '0', 'Enter a factor above 0, up to 1'],
    ['criticalFactor', '1.5', 'Enter a factor above 0, up to 1'],
  ] as const)('%s = "%s" → %s', (key, value, message) => {
    const typed = draft({ [key]: value });
    expect(draftErrors(typed)).toEqual({ [key]: message });
    expect(inputOf(typed, null)).toBeNull();
  });

  it('the bad-actor pair: both or neither; the message on the field that is wrong', () => {
    const pair = 'Enter hours above 0 and whole days of 1 or more, or leave both empty';
    expect(draftErrors(draft({ cumulativeHours: '', cumulativeDays: '' }))).toEqual({});
    expect(draftErrors(draft({ cumulativeHours: '8', cumulativeDays: '' }))).toEqual({ cumulativeDays: pair });
    expect(draftErrors(draft({ cumulativeHours: '0', cumulativeDays: '90' }))).toEqual({ cumulativeHours: pair });
    expect(inputOf(draft({ cumulativeHours: '8', cumulativeDays: '' }), null)).toBeNull();
  });

  it('the money limit needs its currency; an empty limit is valid', () => {
    expect(draftErrors(draft({ costThreshold: '3000', costCurrency: '' }))).toEqual({ costCurrency: 'Choose the money limit’s currency' });
    expect(draftErrors(draft({ costThreshold: 'abc', costCurrency: 'USD' }))).toEqual({ costThreshold: 'Enter an amount, or leave it empty' });
    expect(draftErrors(draft({ costThreshold: '', costCurrency: '' }))).toEqual({});
    expect(inputOf(draft({ costThreshold: '3000', costCurrency: '' }), null)).toBeNull();
  });

  it('an empty optional share is valid (the trigger is off)', () => {
    expect(draftErrors(draft({ lostQuantityPercent: '' }))).toEqual({});
  });
});
