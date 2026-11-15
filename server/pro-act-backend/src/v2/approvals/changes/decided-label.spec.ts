import { decidedAfterLabel, PENDING_LABEL } from './decided-label';
import { changeSetOf } from './field-diff';

/**
 * Fix round 9 (page 42 follow-up of UI review 42.5): a decided record's What changes no longer heads its value column
 * "Pending"; it reads the decision ("Approved", "Rejected", "Returned") or simply "Value".
 */
describe('the value column of a decided record (fix round 9)', () => {
  it('a pending record keeps "Pending"', () => {
    expect(decidedAfterLabel('rate', null, PENDING_LABEL)).toBe('Pending');
  });

  it.each([
    ['rate', 'approved', 'Approved'],
    ['rule', 'activated', 'Approved'],
    ['adjustment', 'rejected', 'Rejected'],
    ['plan', 'returned', 'Returned'],
    ['rate-import', 'returned', 'Returned'],
    // owner D35: a rejected RCA closure reads "Rejected" everywhere (stored as "returned")
    ['rca-closure', 'returned', 'Rejected'],
    ['rca-closure', 'closed', 'Value'],
    ['rca-closure', 'reopened', 'Value'],
    ['rule', 'retired', 'Value'],
    ['month-finance', 'signed_off', 'Value'],
    ['month-finance', 'reopened', 'Value'],
    ['month-lock', 'locked', 'Value'],
  ])('%s %s → "%s"', (kind, decision, word) => {
    expect(decidedAfterLabel(kind, decision, PENDING_LABEL)).toBe(word);
  });

  it('a column the kind names itself keeps its words once decided', () => {
    expect(
      decidedAfterLabel('stop-merge', 'merged', 'Suggested duplicate'),
    ).toBe('Suggested duplicate');
    expect(decidedAfterLabel('period-review', 'approved', 'Revision 3')).toBe(
      'Revision 3',
    );
  });

  it('"Pending" is the label a change set gets when its kind names none', () => {
    expect(
      changeSetOf({
        id: 'x',
        after: { a: 1 },
        before: null,
        specs: [{ key: 'a', label: 'A' }],
      }).afterLabel,
    ).toBe(PENDING_LABEL);
  });
});
