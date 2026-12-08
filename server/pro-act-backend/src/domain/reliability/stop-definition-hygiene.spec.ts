import { readFileSync } from 'fs';
import { join } from 'path';
import { grepSources } from '../../../test/support/source-scan';

/** D-P7-4: the unplanned predicate lives in one place; frozen readers keep their own text. */
describe('stop definition hygiene (D-P7-4)', () => {
  it('no unplanned schedule_class literal outside stop-definition, migrations and effectiveness-exposure (frozen v3)', () => {
    expect(
      grepSources(/schedule_class" (=|IN \() ?'unplanned'/, {
        except: [
          'src/domain/reliability/stop-definition',
          'src/database/migrations/',
          'src/rca-case/effectiveness-exposure.ts',
        ],
      }),
    ).toEqual([]);
  });

  it('the RCA effectiveness exposure stays on its frozen query version rca-exposure-v3 (CA3)', () => {
    const source = readFileSync(
      join(__dirname, '../../rca-case/effectiveness-exposure.ts'),
      'utf8',
    );
    expect(source).toContain(`EXPOSURE_QUERY_VERSION = 'rca-exposure-v3'`);
  });
});
