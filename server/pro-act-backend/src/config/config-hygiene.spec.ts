import * as dotenv from 'dotenv';
import { grepSources, sourceFiles } from '../../test/support/source-scan';
import { LEGACY_ENV_READERS } from './legacy-env-readers';

/** Task 0.5b: every operational setting is read through `appConfig()` (src/config). */
describe('configuration hygiene', () => {
  it('reads process.env and envInt only inside src/config, applied migrations or an allowlisted legacy reader', () => {
    expect(sourceFiles()).toContain('src/main.ts'); // the scan is not empty
    const offenders = grepSources(/process\.env|envInt\(/, {
      except: ['src/config/', 'src/database/migrations/'],
    }).filter((f) => !(f in LEGACY_ENV_READERS));
    expect(offenders).toEqual([]);
  });

  it('keeps the allowlist exact: legacyEnvInt only in allowlisted files, each of which still reads the environment', () => {
    const allowlisted = Object.keys(LEGACY_ENV_READERS).sort();
    expect(allowlisted.length).toBeGreaterThan(0);
    const legacyUsers = grepSources(/legacyEnvInt\(/, {
      except: ['src/config/'],
    });
    expect(legacyUsers.filter((f) => !allowlisted.includes(f))).toEqual([]);
    expect(grepSources(/process\.env|legacyEnvInt\(/)).toEqual(
      expect.arrayContaining(allowlisted),
    );
  });

  it('no legacy env reader is left for P6 (6.6: reminder timings per plant, concurrent products per unit)', () => {
    expect(Object.keys(LEGACY_ENV_READERS)).not.toContain(
      'src/notifications/work-reminder-config.ts',
    );
    expect(Object.keys(LEGACY_ENV_READERS)).not.toContain(
      'src/plans/plan-period-generator.service.ts',
    );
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
