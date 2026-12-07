import * as fs from 'fs';
import * as path from 'path';
import { Dec, formatDec } from '../../src/domain/actuals/decimal';
import { reconciledValuation } from '../../src/domain/valuation/reconciled-valuation';
import { valueLine } from '../../src/domain/valuation/value-line';
import {
  storeLineValuation,
  loadLineValuation,
} from '../../src/domain/valuation/valuation-snapshot';
import {
  TotalsLine,
  valuationTotals,
} from '../../src/domain/valuation/valuation-totals';
import {
  VALUATION_ENGINE_VERSION,
  ValuationContext,
  ValuationLineInput,
  ValuationPolicySnapshot,
  ValuationRateSnapshot,
} from '../../src/domain/valuation/valuation.types';
import {
  EXTRUDER1_STOP,
  EXTRUDER1_STOP_MARGIN_USD,
  HD5502_MARGIN_USD_PER_T,
  HDPE_USD_POLICY,
} from './valuation/hdpe-usd';

/**
 * Plan 2.6 through the pure valuation domain, USD only (owner decision 9): T38 (missing price), T45 (one reporting
 * currency: USD totals with no FX ids, a legacy IRR-priced component never converted), VAL02 exclusivity of views and
 * the `independent_components` rule, effective-dated rates split inside a line, 8-dp storage, the unapproved-policy
 * rule and the reconciled (2.8) valuation. Persisted versions run in `valuation.int-spec.ts`.
 */
const fixture = (id: string) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, `${id}.json`), 'utf8')) as {
    id: string;
    owner_subphase: string;
  };

const PROFILE = '11111111-1111-4111-8111-111111111111';
const IMPACT = '22222222-2222-4222-8222-222222222222';
const OTHER_IMPACT = '33333333-3333-4333-8333-333333333333';
const T10 = new Date('2027-03-01T06:30:00Z');
const at = (minutes: number) => new Date(T10.getTime() + minutes * 60_000);
const str = (value: Dec | null) => (value === null ? null : formatDec(value));

function rate(
  id: string,
  basis: ValuationRateSnapshot['basis'],
  value: string,
  overrides: Partial<ValuationRateSnapshot> = {},
): ValuationRateSnapshot {
  return {
    id,
    version: 1,
    ownerId: basis === 'cost_per_hour' ? IMPACT : PROFILE,
    basis,
    value,
    currency: 'USD',
    perUom: basis === 'cost_per_hour' ? 'h' : 't',
    from: '2026-01-01T00:00:00Z',
    to: null,
    ...overrides,
  };
}

function context(
  rates: ValuationRateSnapshot[],
  overrides: Partial<ValuationPolicySnapshot> = {},
): ValuationContext {
  return {
    engineVersion: VALUATION_ENGINE_VERSION,
    policy: { ...HDPE_USD_POLICY, ...overrides },
    rates,
  };
}

function line(overrides: Partial<ValuationLineInput> = {}): ValuationLineInput {
  return {
    kind: 'availability',
    quantity: new Dec(25),
    uom: 't',
    start: at(0),
    end: at(60),
    seconds: null,
    profileId: PROFILE,
    impactCodeId: null,
    ...overrides,
  };
}

function totalsLine(
  input: ValuationLineInput,
  ctx: ValuationContext,
  overrides: Partial<TotalsLine> = {},
): TotalsLine {
  return {
    sliceId: 'slice-1',
    ledger: 'capacity',
    kind: input.kind,
    uom: input.uom,
    quantity: input.quantity,
    impactCodeId: input.impactCodeId,
    valuation: valueLine(input, ctx),
    ...overrides,
  };
}

describe('valuation (plan 2.6, VAL01–VAL03)', () => {
  it('T38 missing price: quantity remains, amount null and unvalued, totals show the unvalued quantity', () => {
    expect(fixture('T38').owner_subphase).toBe('2.6');
    const ctx = context([]);
    const valued = valueLine(line(), ctx);
    const margin = valued.views.find((v) => v.view === 'contribution_margin')!;
    expect(margin).toMatchObject({
      status: 'unvalued',
      reason: 'rate_missing',
    });
    expect(margin.amounts.map((a) => a.amount)).toEqual([null]);
    const [usd] = valuationTotals([totalsLine(line(), ctx)], ctx.policy).filter(
      (t) => t.view === 'contribution_margin' && t.currency === 'USD',
    );
    expect(usd.amount).toBeNull();
    expect(usd.status).toBe('unvalued');
    expect(str(usd.unvaluedQuantity)).toBe('25');
    expect(usd.reasons).toEqual(['rate_missing']);
  });

  it('T45 USD only: a 56 t Extruder1 stop at 150 USD/t is 8400 USD with no FX ids', () => {
    expect(fixture('T45').owner_subphase).toBe('2.6');
    const ctx = context([
      rate('m-hd5502', 'contribution_margin', HD5502_MARGIN_USD_PER_T),
    ]);
    const input = line({
      quantity: new Dec(EXTRUDER1_STOP.lostT),
      start: new Date(EXTRUDER1_STOP.start),
      end: new Date(EXTRUDER1_STOP.end),
    });
    const margin = valueLine(input, ctx).views.find(
      (v) => v.view === 'contribution_margin',
    )!;
    expect(
      margin.amounts.map((a) => [a.currency, str(a.amount), a.fxRateIds]),
    ).toEqual([['USD', EXTRUDER1_STOP_MARGIN_USD, []]]);
    const [total] = valuationTotals(
      [totalsLine(input, ctx)],
      ctx.policy,
    ).filter((t) => t.view === 'contribution_margin');
    expect(total).toMatchObject({
      currency: 'USD',
      status: 'valued',
      fxMissingLines: 0,
      fxRateIds: [],
    });
    expect(str(total.amount)).toBe('8400');
  });

  it('T45 a component priced in IRR (legacy rate) is unvalued with currency_not_usd, never converted', () => {
    const ctx = context([
      rate('m-irr', 'contribution_margin', '90000000', { currency: 'IRR' }),
    ]);
    const margin = valueLine(line(), ctx).views.find(
      (v) => v.view === 'contribution_margin',
    )!;
    expect(margin.amounts).toEqual([
      expect.objectContaining({
        currency: 'USD',
        amount: null,
        reason: 'currency_not_usd',
      }),
    ]);
  });

  it('VAL02: margin and time cost are separate views, never summed (2 500 and 1 200, not 3 700)', () => {
    const rates = [
      rate('m', 'contribution_margin', '100'),
      rate('c', 'cost_per_hour', '1200'),
    ];
    const input = line({ seconds: new Dec(3600), impactCodeId: IMPACT });
    const ctx = context(rates);
    const totals = valuationTotals([totalsLine(input, ctx)], ctx.policy).filter(
      (t) => t.currency === 'USD',
    );
    const byView = Object.fromEntries(
      totals.map((t) => [t.view, str(t.amount)]),
    );
    expect(byView).toEqual({
      contribution_margin: '2500',
      cost_per_hour: '1200',
      standard_cost: null,
    });
    expect(totals.some((t) => str(t.amount) === '3700')).toBe(false);
  });

  it('VAL02 independent_components: summation only for the impact codes the policy names', () => {
    const rates = [
      rate('m', 'contribution_margin', '100'),
      rate('c', 'cost_per_hour', '1200'),
      rate('c2', 'cost_per_hour', '600', { ownerId: OTHER_IMPACT }),
    ];
    const ctx = context(rates, {
      timeBasisRule: 'independent_components',
      independentImpactCodeIds: [IMPACT],
    });
    const independent = line({ seconds: new Dec(3600), impactCodeId: IMPACT });
    const other = line({ seconds: new Dec(3600), impactCodeId: OTHER_IMPACT });
    const totals = valuationTotals(
      [
        totalsLine(independent, ctx),
        totalsLine(other, ctx, { sliceId: 'slice-2' }),
      ],
      ctx.policy,
    ).filter(
      (t) => t.view === 'independent_components' && t.currency === 'USD',
    );
    expect(totals).toHaveLength(1);
    expect(totals[0].sliceId).toBe('slice-1');
    expect(str(totals[0].amount)).toBe('3700');
  });

  it('effective dating: a rate change at 10:30 values 10:00–10:30 with v1 and 10:30–11:00 with v2', () => {
    const rates = [
      rate('v1', 'contribution_margin', '100', { to: at(30).toISOString() }),
      rate('v2', 'contribution_margin', '120', {
        version: 2,
        from: at(30).toISOString(),
      }),
    ];
    const ctx = context(rates);
    const margin = valueLine(line({ quantity: new Dec(50) }), ctx).views[0];
    expect(
      margin.components.map((c) => [
        c.rateVersionId,
        str(c.quantity),
        str(c.amount),
      ]),
    ).toEqual([
      ['v1', '25', '2500'],
      ['v2', '25', '3000'],
    ]);
    const second = valueLine(
      line({ start: at(30), end: at(60), quantity: new Dec(25) }),
      ctx,
    ).views[0];
    expect(second.components.map((c) => c.rateVersionId)).toEqual(['v2']);
    // a quality line (not time-uniform) takes the rate in force at its valuation date
    const quality = valueLine(
      line({ kind: 'quality', quantity: new Dec(50) }),
      ctx,
    );
    expect(quality.views[0].components.map((c) => c.rateVersionId)).toEqual([
      'v1',
    ]);
  });

  it('a gap in the rate history leaves the whole line unvalued (no partial value)', () => {
    const ctx = context([
      rate('v1', 'contribution_margin', '100', { to: at(30).toISOString() }),
    ]);
    expect(valueLine(line(), ctx).views[0]).toMatchObject({
      status: 'unvalued',
      reason: 'rate_missing',
    });
  });

  it('stores 8 decimals and rounds nothing else; snapshots round-trip', () => {
    const ctx = context([rate('m', 'contribution_margin', '12.3456789')]);
    const valued = valueLine(line({ quantity: new Dec('100.000000005') }), ctx);
    const stored = storeLineValuation(valued, ctx.policy, '2.6.0');
    expect(stored.views[0].amounts[0].amount).toBe('1234.56789006');
    expect(stored.roundingPolicy).toBe('stored_8dp_presentation_minor_units');
    expect(
      loadLineValuation(JSON.parse(JSON.stringify(stored)))?.views[0].status,
    ).toBe('valued');
  });

  it('no valuation before policy approval, and the XXX placeholder never values', () => {
    const rates = [rate('m', 'contribution_margin', '100')];
    const unapproved = valueLine(line(), context(rates, { approved: false }));
    expect(unapproved.views.map((v) => v.reason)).toEqual([
      'policy_unapproved',
      'policy_unapproved',
    ]);
  });

  it('units are never converted: a rate per kg does not value a line in t', () => {
    const ctx = context([
      rate('m', 'contribution_margin', '1', { perUom: 'kg' }),
    ]);
    expect(valueLine(line(), ctx).views[0].reason).toBe('uom_mismatch');
  });

  it('gains and residuals are valued but kept apart from losses', () => {
    const ctx = context([rate('m', 'contribution_margin', '100')]);
    const totals = valuationTotals(
      [
        totalsLine(line(), ctx),
        totalsLine(line({ kind: 'gain', quantity: new Dec(-5) }), ctx),
      ],
      ctx.policy,
    ).filter((t) => t.view === 'contribution_margin' && t.currency === 'USD');
    expect(totals.map((t) => [t.kind, str(t.amount)]).sort()).toEqual([
      ['availability', '2500'],
      ['gain', '-500'],
    ]);
  });

  it('reconciled valuation: decided candidates scale, manual lines are valued from the frozen context', () => {
    const ctx = context([rate('m', 'contribution_margin', '100')]);
    const candidate = valueLine(line(), ctx);
    const result = reconciledValuation({
      context: ctx,
      candidates: [
        {
          lossLineId: 'c1',
          sliceId: 'slice-1',
          kind: 'availability',
          quantity: new Dec(25),
          effectiveQuantity: new Dec(20),
          state: 'adjusted',
          impactCodeId: null,
          valuation: candidate,
        },
      ],
      lines: [
        {
          id: 'm1',
          sliceId: 'slice-1',
          kind: 'quality',
          quantity: new Dec(3),
          uom: null,
          impactCodeId: null,
        },
      ],
      slices: [
        { sliceId: 'slice-1', profileId: PROFILE, start: at(0), uom: 't' },
      ],
    });
    const margins = result.slices.filter(
      (s) => s.view === 'contribution_margin',
    );
    expect(margins.map((s) => [s.currency, str(s.amount)])).toEqual([
      ['USD', '2300'],
    ]);
    const byKind = (kind: string) =>
      result.totals.find(
        (t) =>
          t.kind === kind &&
          t.view === 'contribution_margin' &&
          t.currency === 'USD',
      );
    expect(result.totals.every((t) => t.ledger === 'plan')).toBe(true);
    expect(str(byKind('availability')!.amount)).toBe('2000');
    expect(str(byKind('quality')!.amount)).toBe('300');
  });
});
