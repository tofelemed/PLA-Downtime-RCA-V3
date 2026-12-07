import { grepSources, sourceFiles } from '../../test/support/source-scan';

/** Files allowed to name the base table: writers, the materializer's overlap checks and `lockPeriod` (P4 4.3, A06 / A09 / A27). */
const BASE_TABLE_READERS = [
  'src/database/migrations/',
  'src/periods/period-insert.ts',
  'src/periods/period-materializer.service.ts',
  'src/periods/period-retirement.ts',
  'src/reconciliation/revision-access.ts',
  'src/v2/loss-accounting/',
];

/** P4 4.3: a retired period stays in `production_periods` for its history; every other raw reader sees current periods only. */
describe('current production periods hygiene', () => {
  it('raw SQL reads production periods through current_production_periods', () => {
    expect(sourceFiles()).toContain('src/main.ts');
    expect(
      grepSources(/(FROM|JOIN)\s+"?production_periods"?\b/, {
        except: BASE_TABLE_READERS,
      }),
    ).toEqual([]);
  });
});
