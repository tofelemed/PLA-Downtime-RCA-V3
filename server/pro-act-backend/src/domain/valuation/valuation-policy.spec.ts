import {
  assertUsdOnlyBody,
  parseValuationPolicy,
  VALUATION_POLICY_V4_BODY,
} from './valuation-policy';

const REF = { id: 'p', version: 3, approved: true };

/** Valuation policy version 4 (owner decision 9, 29 Nov 2026): USD only, no FX fields. */
describe('valuation policy v4 (USD only)', () => {
  it('parses the v4 default: USD only, no FX rule', () => {
    const s = parseValuationPolicy(VALUATION_POLICY_V4_BODY, {
      ...REF,
      version: 4,
    });
    expect(s).toMatchObject({
      currencies: ['USD'],
      fxPolicy: 'none',
      defaultBasis: 'economic_impact',
      approved: true,
    });
    expect(s).not.toHaveProperty('fx');
  });

  it('reads stored v2/v3 bodies (review focus 5): FX keys ignored, IRR dropped, an IRR-only body values nothing', () => {
    const v3 = {
      defaultBasis: 'contribution_margin',
      timeBasisRule: 'exclusive',
      reportingCurrencies: ['USD', 'IRR'],
      fxPolicy: 'snapshot',
      fxRateType: 'economic',
      fxDateRule: 'period_average',
      fxAverageMaxDeviation: '0.05',
    };
    expect(parseValuationPolicy(v3, REF).currencies).toEqual(['USD']);
    expect(
      parseValuationPolicy({ ...v3, reportingCurrencies: ['IRR'] }, REF),
    ).toMatchObject({ currencies: [], approved: false });
    expect(
      parseValuationPolicy(
        {
          defaultBasis: 'contribution_margin',
          timeBasisRule: 'exclusive',
          currency: 'XXX',
          fxPolicy: 'none',
        },
        REF,
      ),
    ).toMatchObject({ currencies: [], approved: false });
  });

  it('refuses a new body with IRR, a legacy currency field or an FX field', () => {
    expect(() =>
      assertUsdOnlyBody({
        ...VALUATION_POLICY_V4_BODY,
        reportingCurrencies: ['USD', 'IRR'],
      }),
    ).toThrow('reportingCurrencies must be ["USD"]');
    expect(() =>
      assertUsdOnlyBody({ ...VALUATION_POLICY_V4_BODY, fxPolicy: 'snapshot' }),
    ).toThrow('fxPolicy is no longer accepted');
    expect(() =>
      assertUsdOnlyBody({ ...VALUATION_POLICY_V4_BODY, currency: 'USD' }),
    ).toThrow('currency is no longer accepted (USD only)');
    expect(() => assertUsdOnlyBody(VALUATION_POLICY_V4_BODY)).not.toThrow();
  });
});
