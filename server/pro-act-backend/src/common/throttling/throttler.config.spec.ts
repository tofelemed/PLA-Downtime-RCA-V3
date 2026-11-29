import { loadAppConfig } from '../../config/app-config';
import { throttlerOptionsFromEnv } from './throttler.config';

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
