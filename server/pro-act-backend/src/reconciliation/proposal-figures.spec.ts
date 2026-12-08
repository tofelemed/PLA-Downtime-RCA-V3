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

  describe('valued amounts (ruling 8 Dec: a money-only change after approval restates)', () => {
    const values = (amount: string | null, status = 'valued') => ({
      view: 'contribution_margin',
      policyVersion: 2,
      amounts: [{ currency: 'USD', amount, status }],
    });
    const priced = { ...before, values: values('300') };

    it('equal quantities with a changed USD amount are a restatement', () => {
      expect(
        sameFigures(priced, {
          ledgers: before.ledgers,
          slices: before.slices,
          values: values('120'),
        }),
      ).toBe(false);
      expect(
        sameFigures(priced, {
          ledgers: before.ledgers,
          slices: before.slices,
          values: values(null, 'mixed'),
        }),
      ).toBe(false);
    });

    it('equal figures including money raise none, whatever the policy version', () => {
      expect(
        sameFigures(priced, {
          ledgers: before.ledgers,
          slices: before.slices,
          values: { ...values('300'), policyVersion: 3 },
        }),
      ).toBe(true);
    });

    it('a change in another view (a retired cost per hour) is a restatement with the default view equal', () => {
      const withViews = (cost: string | null) => ({
        ...values('300'),
        views: [
          {
            view: 'contribution_margin',
            currency: 'USD',
            amount: '300',
            status: 'valued',
          },
          {
            view: 'cost_per_hour',
            currency: 'USD',
            amount: cost,
            status: cost ? 'valued' : 'unvalued',
          },
        ],
      });
      const approved = { ...before, values: withViews('120') };
      const preview = (cost: string | null) => ({
        ledgers: before.ledgers,
        slices: before.slices,
        values: withViews(cost),
      });
      expect(sameFigures(approved, preview(null))).toBe(false);
      expect(sameFigures(approved, preview('120'))).toBe(true);
    });

    it('a side without valued amounts (a run before plan 2.6, a preview without valuation) compares quantities only', () => {
      expect(
        sameFigures(before, {
          ledgers: before.ledgers,
          slices: before.slices,
          values: values('120'),
        }),
      ).toBe(true);
      expect(
        sameFigures(priced, { ledgers: before.ledgers, slices: before.slices }),
      ).toBe(true);
    });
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
