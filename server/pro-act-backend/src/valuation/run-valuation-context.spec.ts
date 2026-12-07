import { HDPE_USD_POLICY } from '../../test/fixtures/valuation/hdpe-usd';
import { ValuationContext } from '../domain/valuation/valuation.types';
import { runValuationContext } from './run-valuation-context';

/** A context frozen by valuation 2.8.1 (IRR first, FX snapshot and rule), as `calculation_runs.valuation_context` holds it. */
function legacyContext(): ValuationContext {
  const legacy = {
    engineVersion: '2.8.1',
    rates: [],
    fx: [
      {
        id: 'fx-hdpe-oct',
        version: 1,
        fromCurrency: 'USD',
        toCurrency: 'IRR',
        rate: '600000',
        from: '2026-10-01T00:00:00Z',
        to: null,
      },
    ],
    policy: {
      ...HDPE_USD_POLICY,
      currencies: ['IRR', 'USD'],
      fxPolicy: 'snapshot',
      fx: {
        rateType: 'economic',
        dateRule: 'event_date',
        maxAverageDeviation: '0.05',
      },
    },
  };
  return legacy as unknown as ValuationContext;
}

describe('runValuationContext (D-P2-6: stored run contexts are read in USD only)', () => {
  it('a pre-USD context (IRR first, FX snapshot) reports USD only and carries no FX', () => {
    const legacy = {
      engineVersion: '2.8.1',
      rates: [],
      fx: [
        {
          id: 'fx-hdpe-oct',
          version: 1,
          fromCurrency: 'USD',
          toCurrency: 'IRR',
          rate: '600000',
          from: '2026-10-01T00:00:00Z',
          to: null,
        },
      ],
      policy: {
        ...HDPE_USD_POLICY,
        currencies: ['IRR', 'USD'],
        fxPolicy: 'snapshot',
        fx: {
          rateType: 'economic',
          dateRule: 'event_date',
          maxAverageDeviation: '0.05',
        },
      },
    };
    const ctx = runValuationContext({
      valuationContext: legacy as unknown as ValuationContext,
    })!;
    expect(ctx.policy).toMatchObject({ currencies: ['USD'], fxPolicy: 'none' });
    expect(ctx).not.toHaveProperty('fx');
    expect(ctx.policy).not.toHaveProperty('fx');
    expect(runValuationContext(null)).toBeNull();
  });

  it('keeps everything else as stored (engine version, policy ref, rates, month window gone) and never mutates the run', () => {
    const stored = {
      ...legacyContext(),
      fxAverage: { from: '2026-10-01T00:00:00Z', to: '2026-11-01T00:00:00Z' },
    } as ValuationContext;
    const before = JSON.stringify(stored);
    const ctx = runValuationContext({ valuationContext: stored })!;
    expect(ctx.engineVersion).toBe('2.8.1');
    expect(ctx.policy).toMatchObject({
      id: 'policy-hdpe-4',
      version: 4,
      approved: true,
    });
    expect(ctx.rates).toEqual([]);
    expect(ctx).not.toHaveProperty('fxAverage');
    expect(JSON.stringify(stored)).toBe(before);
  });

  it('a USD-only context comes back equal; an IRR-only one lists no currency; no run or no context is null', () => {
    const usd: ValuationContext = {
      engineVersion: '2.9.0',
      policy: HDPE_USD_POLICY,
      rates: [],
    };
    expect(runValuationContext({ valuationContext: usd })).toEqual(usd);
    const irrOnly = legacyContext();
    irrOnly.policy.currencies = ['IRR'];
    expect(
      runValuationContext({ valuationContext: irrOnly })!.policy.currencies,
    ).toEqual([]);
    expect(runValuationContext(undefined)).toBeNull();
    expect(runValuationContext({ valuationContext: null })).toBeNull();
  });
});
