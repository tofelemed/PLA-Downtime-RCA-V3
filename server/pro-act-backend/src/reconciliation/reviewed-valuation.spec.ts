import {
  EXTRUDER1_STOP,
  EXTRUDER1_STOP_MARGIN_IRR_LEGACY,
  EXTRUDER1_STOP_MARGIN_USD,
  HD5502_MARGIN_USD_PER_T,
  HDPE_USD_POLICY,
  LEGACY_IRR_PER_USD,
} from '../../test/fixtures/valuation/hdpe-usd';
import { Dec, formatDec } from '../domain/actuals/decimal';
import { StoredLineValuation } from '../domain/valuation/valuation-snapshot';
import { approvalValuation } from './period-approval-event';
import { approvedValuesPart } from './proposal-values';
import { RevisionState } from './revision-state';
import {
  approvedLedgerLines,
  approvedValueTotals,
  reviewedValuation,
} from './reviewed-valuation';

const SLICE = 's-day-3nov';

/** The run context valuation 2.8.1 froze on HDPE-TRAIN before USD only: IRR first, an FX snapshot and rule. */
function legacyContext(): unknown {
  return {
    engineVersion: '2.8.1',
    policy: {
      ...HDPE_USD_POLICY,
      id: 'policy-hdpe-3',
      version: 3,
      currencies: ['IRR', 'USD'],
      fxPolicy: 'snapshot',
      fx: {
        rateType: 'economic',
        dateRule: 'event_date',
        maxAverageDeviation: null,
      },
    },
    rates: [
      {
        id: 'm-hd5502',
        version: 1,
        ownerId: 'profile-hd5502',
        basis: 'contribution_margin',
        value: HD5502_MARGIN_USD_PER_T,
        currency: 'USD',
        perUom: 't',
        from: '2026-10-01T00:00:00Z',
        to: null,
      },
    ],
    fx: [
      {
        id: 'fx-hdpe-oct',
        version: 1,
        fromCurrency: 'USD',
        toCurrency: 'IRR',
        rate: LEGACY_IRR_PER_USD,
        from: '2026-10-01T00:00:00Z',
        to: null,
      },
    ],
  };
}

/** The Extruder1 stop line as the 2.8.1 run stored it: 5,040,000,000 IRR (converted) first, then 8,400 USD. */
function storedStop(): StoredLineValuation {
  const margin = {
    rateVersionId: 'm-hd5502',
    rateVersion: 1,
    from: EXTRUDER1_STOP.start,
    to: EXTRUDER1_STOP.end,
    currency: 'USD',
    unitValue: HD5502_MARGIN_USD_PER_T,
    quantity: EXTRUDER1_STOP.lostT,
    seconds: null,
    amount: EXTRUDER1_STOP_MARGIN_USD,
  };
  return {
    engineVersion: '2.8.1',
    policyId: 'policy-hdpe-3',
    policyVersion: 3,
    valuationDate: EXTRUDER1_STOP.start,
    seconds: null,
    roundingPolicy: 'stored_8dp_presentation_minor_units',
    views: [
      {
        view: 'contribution_margin',
        status: 'valued',
        reason: null,
        components: [margin],
        amounts: [
          {
            currency: 'IRR',
            amount: EXTRUDER1_STOP_MARGIN_IRR_LEGACY,
            reason: null,
            fxRateIds: ['fx-hdpe-oct'],
            native: false,
          },
          {
            currency: 'USD',
            amount: EXTRUDER1_STOP_MARGIN_USD,
            reason: null,
            fxRateIds: [],
            native: true,
          },
        ],
      },
    ],
  };
}

/** A revision of the 3 Nov Day shift whose run was calculated (and approved) under valuation 2.8.1. */
function legacyState(): RevisionState {
  const lostT = new Dec(EXTRUDER1_STOP.lostT);
  const state = {
    run: { valuationContext: legacyContext() },
    candidateLines: [
      {
        id: 'line-stop',
        autoKey: 'stop-extruder1',
        sliceId: SLICE,
        kind: 'availability',
        quantity: EXTRUDER1_STOP.lostT,
        impactCodeId: null,
        valuation: storedStop(),
      },
    ],
    reconciliation: {
      candidates: [
        {
          autoKey: 'stop-extruder1',
          sliceId: SLICE,
          state: 'accepted',
          effectiveQuantity: lostT,
        },
      ],
      slices: [{ sliceId: SLICE, uom: 't' }],
      lineFlags: [],
    },
    lines: [],
    slices: [
      {
        id: SLICE,
        profileId: 'profile-hd5502',
        productId: 'product-hd5502',
        windowFrom: new Date('2026-11-03T02:30:00Z'),
        windowTo: new Date('2026-11-03T14:30:00Z'),
      },
    ],
    eventSpans: new Map(),
  };
  return state as unknown as RevisionState;
}

describe('history readers on a run frozen before USD only (D-P2-6, review focus 1)', () => {
  it('reports the stored 8400 USD only, from the stored context and amounts, never recomputed', () => {
    const state = legacyState();
    const valuation = reviewedValuation(state)!;
    expect(valuation).toMatchObject({
      engineVersion: '2.8.1',
      policyVersion: 3,
      currencies: ['USD'],
      fxPolicy: 'none',
    });
    expect(valuation.lines[0].views[0].amounts).toEqual([
      {
        currency: 'USD',
        amount: EXTRUDER1_STOP_MARGIN_USD,
        reason: null,
        fxRateIds: [],
      },
    ]);
    expect(valuation.slices.map((s) => [s.currency, s.amount])).toEqual([
      ['USD', EXTRUDER1_STOP_MARGIN_USD],
    ]);
  });

  it('approval writes USD rows only and the proposal before-side and PeriodApproved say 8400 USD', () => {
    const state = legacyState();
    const totals = approvedValueTotals(state);
    expect(totals.map((t) => [t.currency, formatDec(t.amount!)])).toEqual([
      ['USD', '8400'],
    ]);
    const [line] = approvedLedgerLines(state);
    expect(line.valuation.views[0].amounts.map((a) => a.currency)).toEqual([
      'USD',
    ]);
    expect(approvedValuesPart(state).values?.amounts).toEqual([
      { currency: 'USD', amount: '8400', status: 'valued' },
    ]);
    expect(approvalValuation(state)).toMatchObject({
      status: 'valued',
      currencies: ['USD'],
      totals: [{ currency: 'USD', amount: '8400' }],
    });
  });

  it('leaves the stored run context and line snapshot exactly as stored', () => {
    const state = legacyState();
    const before = JSON.stringify([state.run, state.candidateLines]);
    reviewedValuation(state);
    approvedValueTotals(state);
    expect(JSON.stringify([state.run, state.candidateLines])).toBe(before);
  });
});
