import { Logger } from '@nestjs/common';
import * as appConfigModule from './app-config';
import {
  AppConfigError,
  loadAppConfig,
  resetAppConfigForTests,
} from './app-config';
import { loadConfigOrExit } from './load-config-or-exit';
import * as processTimeZone from './process-time-zone';

describe('loadConfigOrExit (process entry check of main.ts and worker.ts)', () => {
  const saved = process.env;
  let error: jest.SpyInstance;
  let pin: jest.SpyInstance;

  beforeEach(() => {
    error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    // The real pin checks the zone of the Jest process itself (process-time-zone.spec.ts covers it in a
    // child process), so these cases pass whatever zone Jest runs in (TEST_TZ).
    pin = jest
      .spyOn(processTimeZone, 'pinProcessTimeZone')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = saved;
    process.exitCode = undefined;
    resetAppConfigForTests();
    jest.restoreAllMocks();
  });

  it('returns true and leaves the exit code alone for a valid configuration', () => {
    process.env = { NODE_ENV: 'test' };
    resetAppConfigForTests();
    expect(loadConfigOrExit()).toBe(true);
    expect(pin).toHaveBeenCalledTimes(1);
    expect(process.exitCode).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
  });

  it('logs one Config error naming every invalid key and sets exit code 78', () => {
    process.env = { NODE_ENV: 'test', PORT: 'abc', DB_SSL: 'maybe' };
    resetAppConfigForTests();
    expect(loadConfigOrExit()).toBe(false);
    expect(process.exitCode).toBe(78);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(
      'DB_SSL: must be a boolean value (got "maybe")\nPORT: must be an integer number (got "abc")',
    );
  });

  it('pins the process time zone to UTC before the configuration is read', () => {
    const calls: string[] = [];
    pin.mockImplementation(() => {
      calls.push('pinProcessTimeZone');
    });
    jest.spyOn(appConfigModule, 'appConfig').mockImplementation(() => {
      calls.push('appConfig');
      return loadAppConfig({ NODE_ENV: 'test' });
    });
    expect(loadConfigOrExit()).toBe(true);
    expect(calls).toEqual(['pinProcessTimeZone', 'appConfig']);
  });

  it('exits 78 like any configuration error when the time zone cannot be pinned to UTC', () => {
    pin.mockImplementation(() => {
      throw new AppConfigError([
        {
          key: 'TZ',
          reason: 'the process time zone could not be pinned to UTC',
        },
      ]);
    });
    const config = jest.spyOn(appConfigModule, 'appConfig');
    expect(loadConfigOrExit()).toBe(false);
    expect(process.exitCode).toBe(78);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(
      'TZ: the process time zone could not be pinned to UTC',
    );
    expect(config).not.toHaveBeenCalled();
  });

  it('rethrows anything that is not a configuration error', () => {
    jest.spyOn(appConfigModule, 'appConfig').mockImplementation(() => {
      throw new TypeError('boom');
    });
    expect(() => loadConfigOrExit()).toThrow('boom');
    expect(process.exitCode).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
  });
});
