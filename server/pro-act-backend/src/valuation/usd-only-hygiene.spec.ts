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

  it('no FX column or field is left (8.2a); only the reviewed content of runs valued before 2.10.0 names them (D-P8-6)', () => {
    expect(
      grepSources(
        /fxRateIds|fxMissingLines|fxProvisionalLines|fxProvisional|nativeAmount|\bnative\b|fx_rate_ids|fx_missing_lines|fx_provisional_lines|native_amount/,
        {
          except: [
            'src/database/migrations/',
            // the D-P8-6 legacy shape and the domain sum it needs (nothing stores or serves them)
            'src/reconciliation/reviewed-valuation.ts',
            'src/domain/valuation/valuation.types.ts',
            'src/domain/valuation/valuation-totals.ts',
            'src/domain/valuation/reconciled-valuation.ts',
          ],
        },
      ),
    ).toEqual([]);
  });
});
