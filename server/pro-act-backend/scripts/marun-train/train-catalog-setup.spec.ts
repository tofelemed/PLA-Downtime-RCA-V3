import { assertUsdOnlyBody } from '../../src/domain/valuation/valuation-policy';
import * as catalogSetup from './train-catalog-setup';
import { VALUATION_POLICY } from './train-catalog-setup';

describe('train catalog setup (USD only)', () => {
  it('the Marun guide policy is a valid USD-only v4 body and no FX constant is exported', () => {
    // every body key is checked, so a leftover fxPolicy / fxRateType / fxDateRule fails the test
    const REQUEST_ONLY = ['effectiveFrom', 'backdateReason', 'notes'];
    const body = Object.fromEntries(
      Object.entries(VALUATION_POLICY).filter(
        ([key]) => !REQUEST_ONLY.includes(key),
      ),
    );
    expect(() => assertUsdOnlyBody(body)).not.toThrow();
    expect(body.reportingCurrencies).toEqual(['USD']);
    expect(Object.keys(catalogSetup)).not.toContain('FX_RATE');
  });
});
