import { grepSources } from '../../../test/support/source-scan';
import {
  isReportingCurrency,
  onlyReported,
  REPORTING_CURRENCIES,
} from './reporting-currency';

/** Owner decision 9 (29 Nov 2026): Traverse Forge values money in USD only. */
describe('reporting currency (USD only)', () => {
  it('USD is the only reporting currency', () => {
    expect(REPORTING_CURRENCIES).toEqual(['USD']);
    expect([
      isReportingCurrency('USD'),
      isReportingCurrency('IRR'),
      isReportingCurrency(null),
    ]).toEqual([true, false, false]);
  });

  it('keeps only the USD entry of a stored IRR-first list', () => {
    expect(
      onlyReported([
        { currency: 'IRR', amount: '5040000000' },
        { currency: 'USD', amount: '8400' },
      ]),
    ).toEqual([{ currency: 'USD', amount: '8400' }]);
  });

  it('no per-module copy of the currency list is left (8.2b)', () => {
    expect(
      grepSources(
        /COST_CURRENCIES|CLAIM_CURRENCIES|PDF_CURRENCIES|BAD_ACTOR_CURRENCIES|RCA_PORTFOLIO_CURRENCIES/,
      ),
    ).toEqual([]);
  });
});
