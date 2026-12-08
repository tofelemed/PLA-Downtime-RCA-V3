import { readFileSync } from 'fs';
import { join } from 'path';

const SRC = join(__dirname, '..');

/**
 * P7 7.1 (F12): `assets.unit_id` is `uuid` with a foreign key to `units`. SQL that still compares it with text fails
 * with "operator does not exist: uuid = text", so the readers of the column compare uuid with uuid.
 */
describe('assets.unit_id readers compare uuid with uuid (7.1, F12)', () => {
  const read = (path: string) => readFileSync(join(SRC, path), 'utf8');

  it('the master-data summary counts assets of uuid unit ids', () => {
    const sql = read('v2/master-data/master-data-summary.service.ts');
    expect(sql).not.toMatch(/a\."unit_id" = ANY\(\$3::text\[\]\)/);
    expect(sql).toMatch(/a\."unit_id" = ANY\(\$3::uuid\[\]\)/);
  });

  it('the RCA case writer checks the asset of a unit as uuid', () => {
    const sql = read('rca-case/rca-case-writer.ts');
    expect(sql).not.toMatch(/"unit_id" = \$3::text/);
    expect(sql).toMatch(/"unit_id" = \$3::uuid/);
  });

  it('the units list reads asset presence without a text cast', () => {
    const sql = read('v2/units/unit-asset-presence.ts');
    expect(sql).not.toMatch(/a\.unit_id = u\.id::text/);
    expect(sql).toMatch(/a\.unit_id = u\.id\b/);
  });
});
