import { execFileSync } from 'child_process';
import { resolve } from 'path';
import { AppConfigError } from './app-config';
import { pinProcessTimeZone } from './process-time-zone';

const BACKEND_ROOT = resolve(__dirname, '..', '..');
/** a child process compiles the module with ts-node before it runs: far beyond Jest's 5 s default */
const CHILD_TIMEOUT_MS = 60_000;

// Jest gives each test file its own copy of process.env, so an in-process
// `process.env.TZ = 'Asia/Tehran'` changes nothing. The cases run a child process started in Tehran (B-1.1 b).
const inTehran = (code: string): string =>
  execFileSync(
    process.execPath,
    [require.resolve('ts-node/dist/bin'), '-T', '-e', code],
    {
      cwd: BACKEND_ROOT,
      env: { ...process.env, TZ: 'Asia/Tehran' },
      encoding: 'utf8',
    },
  );

describe('pinProcessTimeZone (Node runs in UTC whatever the host zone)', () => {
  it(
    'the child really starts in Asia/Tehran (control: proves the next case can fail)',
    () => {
      expect(
        inTehran(
          `process.stdout.write(Intl.DateTimeFormat().resolvedOptions().timeZone)`,
        ),
      ).toBe('Asia/Tehran');
    },
    CHILD_TIMEOUT_MS,
  );

  it(
    'pins a process started in Asia/Tehran to UTC',
    () => {
      expect(
        inTehran(`require('./src/config/process-time-zone').pinProcessTimeZone();
    process.stdout.write(Intl.DateTimeFormat().resolvedOptions().timeZone + ' ' + new Date(2026, 10, 3, 4, 0).toISOString())`),
      ).toBe('UTC 2026-11-03T04:00:00.000Z');
    },
    CHILD_TIMEOUT_MS,
  );
});

describe('pinProcessTimeZone when the zone does not take', () => {
  afterEach(() => jest.restoreAllMocks());

  it('throws an AppConfigError naming TZ, so the process entry exits 78', () => {
    const actual = new Intl.DateTimeFormat().resolvedOptions();
    jest
      .spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
      .mockReturnValue({ ...actual, timeZone: 'Asia/Tehran' });
    let thrown: unknown;
    try {
      pinProcessTimeZone();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(AppConfigError);
    expect(thrown).toMatchObject({
      keys: ['TZ'],
      message: 'TZ: the process time zone could not be pinned to UTC',
    });
  });
});
