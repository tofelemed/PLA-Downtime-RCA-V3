import { describe, expect, it } from 'vitest';
import type { ApprovalChangeField } from '@/api/v2/types/approvals';
import { changeDigits, fractionDigitsOf, wordsOf } from './change-format';

const field = (extra: Partial<ApprovalChangeField>): ApprovalChangeField => ({
  key: 'k', label: 'Value', before: null, after: null, unit: 't', currency: null, format: 'quantity', group: null, changed: true, ...extra,
});

describe('changeDigits (page 41 ruling 14)', () => {
  it('reads tonnes in the plant’s two digits', () => {
    expect(changeDigits(field({ before: '15.00', after: '56.0667' }))).toBe(2);
  });

  it('shows more digits when two would hide the change', () => {
    expect(changeDigits(field({ before: '28.004', after: '28.006' }))).toBe(3);
  });

  it('a one-sided value reads two digits', () => {
    expect(changeDigits(field({ before: null, after: '40.12345', changed: false }))).toBe(2);
  });

  it('a number without a unit keeps the digits it carries', () => {
    expect(changeDigits(field({ format: 'number', unit: null, before: null, after: '0.985', changed: false }))).toBe(3);
  });

  it('a number with a unit reads like a quantity', () => {
    expect(changeDigits(field({ format: 'number', unit: 'IRR per USD', before: '600000', after: '610000' }))).toBe(2);
  });
});

describe('fractionDigitsOf and wordsOf', () => {
  it('keep their rules', () => {
    expect(fractionDigitsOf('0.98000000')).toBe(2);
    expect(fractionDigitsOf('600000')).toBe(0);
    expect(wordsOf('contribution_margin')).toBe('contribution margin');
    expect(wordsOf('Notes as written')).toBe('Notes as written');
  });
});
