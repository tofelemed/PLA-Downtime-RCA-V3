import { grepSources, sourceFiles } from '../../test/support/source-scan';

/** Task 2.4b (owner decision 9, D-P2-6): the engine converts nothing and stored history is read in USD only. */
describe('USD-only valuation hygiene', () => {
  it('stored run contexts are read only through runValuationContext; nothing reads fx_rates', () => {
    expect(sourceFiles()).toContain('src/main.ts'); // the scan is not empty
    expect(
      grepSources(/\.valuationContext\b/, {
        except: ['src/valuation/run-valuation-context.ts'],
      }),
    ).toEqual([]);
    // UsdOnlyData (Task 2.6) dropped the table with its stub entity; only migrations name it
    expect(
      grepSources(/fx_rates|FxRateSnapshot|FX_RATE_TYPES/, {
        except: ['src/database/migrations/'],
      }),
    ).toEqual([]);
  });
});
