import { describe, expect, it } from 'vitest';
import { offenders, sourceFiles } from '@/test/source-scan';

/**
 * Task 2.8 (owner decision 9, USD only): no IRR literal, no display-currency import and no currency switch remain in
 * the frontend source; 8.2a: no FX field is left anywhere, tests and fixtures included. Shared scan (8.2b).
 */
const SELF = 'src/features/ux-kit/format/usd-only-hygiene.test.ts';

describe('USD-only hygiene (2.8)', () => {
  it('no IRR literal, no display-currency import, no currency switch remain in src', () => {
    expect(sourceFiles()).toContain('src/main.tsx'); // the scan is not empty
    expect(offenders([/['"]IRR['"]|display-currency|useDisplayCurrency|DisplayCurrencyToggle/])).toEqual([]);
  });

  it('no FX field is left in types, cells, tests or fixtures (8.2a: the server sends none)', () => {
    expect(offenders([/fxRateIds|fxMissingLines|fxProvisional|nativeAmount/], { except: [SELF], includeTests: true })).toEqual([]);
  });

  it('no FX reason label is left (8.2b: no stored row carries one)', () => {
    expect(offenders([/fx_rate_missing|fx_rate_provisional|fx_average_not_representative/], { except: [SELF], includeTests: true })).toEqual([]);
  });
});
