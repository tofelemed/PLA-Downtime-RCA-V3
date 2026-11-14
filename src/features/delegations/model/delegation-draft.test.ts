import { describe, expect, it } from 'vitest';
import { DELEGABLE_ROLES, draftErrors, EMPTY_DRAFT, missingReason, rolesHeldBy, toInput, type Draft } from './delegation-draft';

const NOW = new Date('2026-11-14T00:00:00.000Z');
const DAY = 86_400_000;
const from = '2026-11-20T00:00:00.000Z';
const plus = (ms: number) => new Date(Date.parse(from) + ms).toISOString();
const draft = (patch: Partial<Draft>): Draft => ({ ...EMPTY_DRAFT, delegatorId: 'reza', delegateId: 'fatima', role: 'manager_approver', reason: 'Leave', validFrom: from, validUntil: plus(DAY), ...patch });

describe('the delegation draft (page 61 rulings 9 and 10)', () => {
  it('keeps the five delegable roles in their order and drops every other role', () => {
    expect(DELEGABLE_ROLES).toEqual(['manager_approver', 'production_accountant', 'finance_approver', 'quality_approver', 'metrology_approver']);
    expect(rolesHeldBy(['production_engineer', 'quality_approver', 'Manager', 'manager_approver'])).toEqual(['manager_approver', 'quality_approver']);
    expect(rolesHeldBy(['production_accountant'])).toEqual(['production_accountant']);
    expect(rolesHeldBy([])).toEqual([]);
  });

  it('mirrors the server’s interval rules: at most 90 days, Until after From, not already over', () => {
    expect(draftErrors(draft({ validUntil: plus(90 * DAY) }), NOW)).toEqual({});
    expect(draftErrors(draft({ validUntil: plus(90 * DAY + 1) }), NOW)).toEqual({ validUntil: 'A delegation lasts at most 90 days.' });
    expect(draftErrors(draft({ validUntil: from }), NOW)).toEqual({ validUntil: 'Until must be after From.' });
    expect(draftErrors(draft({ validFrom: '2026-11-01T00:00:00.000Z', validUntil: '2026-11-10T00:00:00.000Z' }), NOW)).toEqual({ validUntil: 'The delegation would already be over.' });
    expect(draftErrors(draft({ validUntil: null }), NOW)).toEqual({});
  });

  it('says why Delegate waits: a missing field, else the broken rule', () => {
    expect(missingReason(draft({}), {})).toBeNull();
    expect(missingReason(draft({ reason: ' ' }), {})).toBe('Fill in every field first.');
    expect(missingReason(draft({ role: '' }), {})).toBe('Fill in every field first.');
    expect(missingReason(draft({}), { validUntil: 'A delegation lasts at most 90 days.' })).toBe('A delegation lasts at most 90 days.');
  });

  it('sends exactly the declared fields: the whole plant as the tenant, a unit as the unit', () => {
    expect(toInput(draft({}), 'tenant-a')).toEqual({
      delegatorId: 'reza',
      delegateId: 'fatima',
      role: 'manager_approver',
      scopeKind: 'tenant',
      scopeId: 'tenant-a',
      reason: 'Leave',
      validFrom: from,
      validUntil: plus(DAY),
    });
    expect(toInput(draft({ unitId: 'unit-100' }), 'tenant-a')).toMatchObject({ scopeKind: 'unit', scopeId: 'unit-100' });
  });
});
