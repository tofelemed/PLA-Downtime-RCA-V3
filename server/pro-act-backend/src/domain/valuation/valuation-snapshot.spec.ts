import {
  EXTRUDER1_STOP,
  EXTRUDER1_STOP_MARGIN_IRR_LEGACY,
  EXTRUDER1_STOP_MARGIN_USD,
  HD5502_MARGIN_USD_PER_T,
  HDPE_USD_POLICY,
} from '../../../test/fixtures/valuation/hdpe-usd';
import { Dec, formatDec } from '../actuals/decimal';
import {
  loadLineValuation,
  reportedLineValuation,
  StoredAmount,
  StoredLineValuation,
} from './valuation-snapshot';
import { valuationTotals } from './valuation-totals';

/** An amount as snapshots stored before valuation 2.10.0 hold it, with the FX keys nothing reads (8.2a). */
type LegacyStoredAmount = StoredAmount & {
  fxRateIds: string[];
  native: boolean;
};

/** A `loss_lines.valuation` snapshot of the 56 t Extruder1 stop as valuation 2.8.1 stored it (one margin view). */
function storedLine(view: { amounts: StoredAmount[] }): StoredLineValuation {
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
        components: [
          {
            rateVersionId: 'm-hd5502',
            rateVersion: 1,
            from: EXTRUDER1_STOP.start,
            to: EXTRUDER1_STOP.end,
            currency: 'USD',
            unitValue: HD5502_MARGIN_USD_PER_T,
            quantity: EXTRUDER1_STOP.lostT,
            seconds: null,
            amount: EXTRUDER1_STOP_MARGIN_USD,
          },
        ],
        amounts: view.amounts,
      },
    ],
  };
}

describe('stored line valuations are read in USD only (D-P2-6, review focus 1)', () => {
  it('a stored IRR-first line valuation totals 8400 USD, never the IRR figure', () => {
    const amounts: LegacyStoredAmount[] = [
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
    ];
    const stored = storedLine({ amounts });
    const valuation = loadLineValuation(stored)!;
    expect(valuation.views[0].amounts.map((a) => a.currency)).toEqual(['USD']);
    const [total] = valuationTotals(
      [
        {
          sliceId: 's-1',
          ledger: 'capacity',
          kind: 'availability',
          uom: 't',
          quantity: new Dec('56'),
          impactCodeId: null,
          valuation,
        },
      ],
      HDPE_USD_POLICY,
    );
    expect(formatDec(total.amount!)).toBe('8400');
    expect(reportedLineValuation(stored)!.views[0].amounts).toHaveLength(1);
  });

  it('the reported snapshot keeps every other field without the FX keys, and the stored object as it was; null stays null', () => {
    const usd: LegacyStoredAmount = {
      currency: 'USD',
      amount: EXTRUDER1_STOP_MARGIN_USD,
      reason: null,
      fxRateIds: [],
      native: true,
    };
    const irr: LegacyStoredAmount = {
      ...usd,
      currency: 'IRR',
      amount: EXTRUDER1_STOP_MARGIN_IRR_LEGACY,
      fxRateIds: ['fx-hdpe-oct'],
      native: false,
    };
    const stored = storedLine({ amounts: [irr, usd] });
    const before = JSON.stringify(stored);
    expect(reportedLineValuation(stored)).toEqual(
      storedLine({
        amounts: [
          { currency: 'USD', amount: EXTRUDER1_STOP_MARGIN_USD, reason: null },
        ],
      }),
    );
    expect(JSON.stringify(stored)).toBe(before);
    expect(reportedLineValuation(null)).toBeNull();
  });

  it('a stored line valued only in IRR reports no amount; an unexpected shape still loads as null', () => {
    const irrOnly = storedLine({
      amounts: [
        {
          currency: 'IRR',
          amount: EXTRUDER1_STOP_MARGIN_IRR_LEGACY,
          reason: null,
        },
      ],
    });
    expect(loadLineValuation(irrOnly)!.views[0].amounts).toEqual([]);
    expect(reportedLineValuation(irrOnly)!.views[0].amounts).toEqual([]);
    expect(loadLineValuation({ views: 'none' })).toBeNull();
    expect(loadLineValuation(null)).toBeNull();
  });
});
