import { loadAppConfig } from '../../config/app-config';
import { DataSource } from 'typeorm';
import { RoutingThrottlerStorage } from './routing-throttler-storage';
import {
  throttlerModuleOptions,
  throttlerOptionsFromEnv,
} from './throttler.config';

const fromEnv = (env: NodeJS.ProcessEnv) =>
  throttlerOptionsFromEnv(loadAppConfig(env));

describe('throttlerOptionsFromEnv', () => {
  it('defaults to 300 requests per minute', () => {
    expect(fromEnv({})).toEqual({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 300 }],
    });
  });

  it('reads positive integers from the environment; junk refuses to start', () => {
    expect(fromEnv({ THROTTLE_LIMIT: '50', THROTTLE_TTL_MS: '1000' })).toEqual({
      throttlers: [{ name: 'default', ttl: 1000, limit: 50 }],
    });
    expect(() => fromEnv({ THROTTLE_LIMIT: '-1' })).toThrow(/THROTTLE_LIMIT/);
    expect(() => fromEnv({ THROTTLE_TTL_MS: 'soon' })).toThrow(
      /THROTTLE_TTL_MS/,
    );
  });
});

describe('throttlerModuleOptions', () => {
  it('keeps the configured limit and routes hits through the shared-aware store', () => {
    const options = throttlerModuleOptions({} as DataSource, loadAppConfig({}));
    expect(options.throttlers).toEqual([
      { name: 'default', ttl: 60_000, limit: 300 },
    ]);
    expect(options.storage).toBeInstanceOf(RoutingThrottlerStorage);
  });
});
