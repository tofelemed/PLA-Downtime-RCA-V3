import { Logger } from '@nestjs/common';
import * as appConfigModule from './app-config';
import { resetAppConfigForTests } from './app-config';
import { loadConfigOrExit } from './load-config-or-exit';

jest.mock('dotenv');

describe('loadConfigOrExit (process entry check of main.ts and worker.ts)', () => {
  const saved = process.env;
  let error: jest.SpyInstance;

  beforeEach(() => {
    error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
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

  it('rethrows anything that is not a configuration error', () => {
    jest.spyOn(appConfigModule, 'appConfig').mockImplementation(() => {
      throw new TypeError('boom');
    });
    expect(() => loadConfigOrExit()).toThrow('boom');
    expect(process.exitCode).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
  });
});
