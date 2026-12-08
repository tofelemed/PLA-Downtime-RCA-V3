import { sameFigures } from './proposal-figures';

const ledger = (sliceId: string, ledgerName: string, gap: string) => ({
  sliceId,
  ledger: ledgerName,
  uom: 't',
  gap,
  flags: [],
});
const slice = (sliceId: string, residual: string) => ({
  sliceId,
  uom: 't',
  residual,
  flags: [],
});

describe('sameFigures (P5 review P7 ruling: hash-only differences raise no restatement)', () => {
  const before = {
    revisionId: 'r1',
    inputHash: 'old',
    ledgers: [ledger('s1', 'plan', '100'), ledger('s1', 'capacity', '120')],
    slices: [slice('s1', '0')],
  };

  it('equal ledgers and slices with a new hash are the same figures, in any row order', () => {
    const after = {
      inputHash: 'new',
      issues: [],
      ledgers: [ledger('s1', 'capacity', '120'), ledger('s1', 'plan', '100')],
      slices: [slice('s1', '0')],
      codingChanges: [],
    };
    expect(sameFigures(before, after)).toBe(true);
  });

  it('a changed total or residual is a restatement', () => {
    expect(
      sameFigures(before, {
        ledgers: [ledger('s1', 'plan', '100'), ledger('s1', 'capacity', '119')],
        slices: [slice('s1', '0')],
      }),
    ).toBe(false);
    expect(
      sameFigures(before, {
        ledgers: before.ledgers,
        slices: [slice('s1', '-62.5')],
      }),
    ).toBe(false);
  });

  it('a re-coded approved line is a restatement even with equal totals', () => {
    expect(
      sameFigures(before, {
        ledgers: before.ledgers,
        slices: before.slices,
        codingChanges: [{ autoKey: 'k', from: 'a', to: 'b' }],
      }),
    ).toBe(false);
  });
});
