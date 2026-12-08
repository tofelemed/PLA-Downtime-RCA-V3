import * as dotenv from 'dotenv';
import { grepSources, sourceFiles } from '../../test/support/source-scan';

/** Task 0.5b: every operational setting is read through `appConfig()` (src/config). */
describe('configuration hygiene', () => {
  it('reads process.env and envInt only inside src/config and applied migrations, with no allowlist (P8 8.1a)', () => {
    expect(sourceFiles()).toContain('src/main.ts'); // the scan is not empty
    const offenders = grepSources(/process\.env|envInt\(/, {
      except: ['src/config/', 'src/database/migrations/'],
    });
    expect(offenders).toEqual([]);
  });

  it('no legacy env reader is left (6.6: reminder timings per plant, concurrent products per unit; 8.1a: PI)', () => {
    expect(grepSources(/legacyEnvInt|LEGACY_ENV_READERS/)).toEqual([]);
    // the lookback window stays an operational key (appConfig().NOTIFY_LOOKBACK_DAYS); the error code
    // CONCURRENT_PRODUCTS_DISABLED stays; applied migrations may name the keys they replaced
    expect(
      grepSources(/NOTIFY_(?!LOOKBACK_DAYS)|CONCURRENT_PRODUCTS(?!_)/, {
        except: ['src/config/', 'src/database/migrations/'],
      }),
    ).toEqual([]);
  });

  it("never loads the developer's .env in a unit run (dotenv mocked by jest.config.js setupFiles)", () => {
    expect(jest.isMockFunction(dotenv.config)).toBe(true); // no jest.mock in this file
  });
});
