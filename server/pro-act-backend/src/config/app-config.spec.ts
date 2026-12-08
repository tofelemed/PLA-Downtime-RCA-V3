import {
  AppConfigError,
  BooleanConfigKey,
  configDefaults,
  loadAppConfig,
  SECRET_KEYS,
} from './app-config';

const keysOf = (env: NodeJS.ProcessEnv): string[] => {
  try {
    loadAppConfig(env);
    return [];
  } catch (e) {
    return (e as AppConfigError).keys;
  }
};

describe('loadAppConfig', () => {
  it('applies schema defaults when keys are unset or empty', () => {
    const config = loadAppConfig({ PORT: '', JWT_SECRET: 's' });
    expect(config.PORT).toBe(4004); // CLAUDE.md: the API runs on 4004 (was `|| 3000`)
    expect(config.CALENDAR_HORIZON_DAYS).toBe(90);
    expect(config.FLOW_MAX_DEPTH).toBe(8);
    expect(config.AUDIT_REQUEST_LOG_RETENTION_DAYS).toBe(30);
    expect(config.AUDIT_TRAIL_RETENTION_DAYS).toBe(30);
    expect(config.RAW_RETENTION_DAYS).toBe(30);
    expect(config.SAMPLE_RETENTION_DAYS).toBe(90);
    expect(config.DB_SCHEMA).toBeNull();
  });

  it('an .env that still sets a removed key starts, and the key is not read (P8 8.1)', () => {
    const removed = {
      LEGACY_INTAKE_ENABLED: 'true',
      PI_BATCH_SIZE: '250',
      PI_SERVER: 'https://pi.plant.local',
      INTAKE_MAX_RETRIES: '10',
    };
    const config = loadAppConfig({ JWT_SECRET: 's', ...removed });
    for (const key of Object.keys(removed)) {
      expect(config).not.toHaveProperty(key);
    }
  });

  it('parses booleans explicitly: "false" is false and "true" is true', () => {
    expect(loadAppConfig({ JWT_SECRET: 's', DB_SSL: 'false' }).DB_SSL).toBe(
      false,
    );
    expect(loadAppConfig({ JWT_SECRET: 's', DB_SSL: 'true' }).DB_SSL).toBe(
      true,
    );
  });

  it('refuses to start and names every invalid key', () => {
    expect(() =>
      loadAppConfig({
        PORT: 'abc',
        DB_POOL_MAX: '0',
        DB_SSL: 'maybe',
        DB_SCHEMA: 'Forge',
      }),
    ).toThrow(AppConfigError);
    expect(
      keysOf({
        PORT: 'abc',
        DB_POOL_MAX: '0',
        DB_SSL: 'maybe',
        DB_SCHEMA: 'Forge',
      }),
    ).toEqual(['DB_POOL_MAX', 'DB_SCHEMA', 'DB_SSL', 'PORT']);
  });

  it('refuses a missing, default or short JWT_SECRET in production and names it', () => {
    for (const JWT_SECRET of [undefined, 'changeme', 'x'.repeat(31)]) {
      expect(keysOf({ NODE_ENV: 'production', JWT_SECRET })).toContain(
        'JWT_SECRET',
      );
    }
    expect(
      keysOf({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(32) }),
    ).not.toContain('JWT_SECRET');
    expect(keysOf({ NODE_ENV: 'development' })).not.toContain('JWT_SECRET'); // outside production: fallback + logged warning
  });

  it('refuses an API_REPLICAS above THROTTLE_LIMIT: every process must keep at least one request per window', () => {
    expect(keysOf({ THROTTLE_LIMIT: '2', API_REPLICAS: '3' })).toContain(
      'API_REPLICAS',
    );
    expect(keysOf({ THROTTLE_LIMIT: '3', API_REPLICAS: '3' })).toEqual([]);
    expect(keysOf({ API_REPLICAS: '2' })).toEqual([]);
  });

  it('keeps the pinned spec values and the existing envInt defaults', () => {
    const config = loadAppConfig({});
    expect(config).toMatchObject({
      CALENDAR_BACKFILL_DAYS: 366,
      PERIOD_MATERIALIZE_MAX_DAYS: 92,
      REPORT_MAX_WINDOW_DAYS: 400,
      MQTT_MAX_FUTURE_SKEW_SECONDS: 300,
      MQTT_MAX_PAST_DAYS: 400,
      MQTT_SESSION_EXPIRY_SECONDS: 86400,
      MQTT_KEEPALIVE_SECONDS: 60,
      PERIOD_SAMPLE_PAGE_SIZE: 10000,
      PERIOD_SAMPLE_MAX_TOTAL: 2000000,
      OUTBOX_BATCH_SIZE: 100,
      EXPORT_MAX_SOURCES: 50000,
      STATE_ENGINE_LATE_SAMPLE_HOURS: 168,
      PROCESS_ROLE: 'all',
      NODE_ENV: 'development',
      JWT_SECRET: 'changeme',
    });
  });

  it('treats a whitespace-only value as unset and trims the others', () => {
    const config = loadAppConfig({ PORT: '  ', DB_HOST: ' db.local ' });
    expect(config.PORT).toBe(4004);
    expect(config.DB_HOST).toBe('db.local');
  });

  it('keeps secrets as given (no trimming), except JWT_SECRET', () => {
    const config = loadAppConfig({
      DB_PASSWORD: '  pass word  ',
      CREDENTIAL_ENCRYPTION_KEY: ' key ',
      JWT_SECRET: ' signing-key ',
    });
    expect(config.DB_PASSWORD).toBe('  pass word  ');
    expect(config.CREDENTIAL_ENCRYPTION_KEY).toBe(' key ');
    expect(config.JWT_SECRET).toBe('signing-key');
    expect(loadAppConfig({ DB_PASSWORD: '' }).DB_PASSWORD).toBe('');
  });

  it('accepts PROCESS_ROLE and NODE_ENV in any case, as before', () => {
    const config = loadAppConfig({
      PROCESS_ROLE: 'WORKER',
      NODE_ENV: ' Test ',
    });
    expect(config.PROCESS_ROLE).toBe('worker');
    expect(config.NODE_ENV).toBe('test');
    expect(loadAppConfig({ PROCESS_ROLE: ' Api ' }).PROCESS_ROLE).toBe('api');
  });

  it('refuses values outside a key’s allowed set', () => {
    expect(
      keysOf({
        PROCESS_ROLE: 'scheduler',
        NODE_ENV: 'staging',
        PORT: '70000',
        JWT_ACCESS_TTL: '15 minutes',
        SHUTDOWN_DRAIN_TIMEOUT_MS: '-1',
      }),
    ).toEqual([
      'JWT_ACCESS_TTL',
      'NODE_ENV',
      'PORT',
      'PROCESS_ROLE',
      'SHUTDOWN_DRAIN_TIMEOUT_MS',
    ]);
    expect(keysOf({ SHUTDOWN_DRAIN_TIMEOUT_MS: '0' })).toEqual([]); // 0 = do not wait (unchanged)
  });

  it('writes one "KEY: reason" line per problem and never echoes a secret', () => {
    let error: unknown;
    try {
      loadAppConfig({
        NODE_ENV: 'production',
        JWT_SECRET: 'short-secret-value',
        PORT: 'abc',
      });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(AppConfigError);
    const lines = (error as AppConfigError).message.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^JWT_SECRET: /);
    expect(lines[1]).toBe('PORT: must be an integer number (got "abc")');
    expect((error as AppConfigError).message).not.toContain(
      'short-secret-value',
    );
  });
});

describe('AppConfigError', () => {
  it('derives sorted, unique keys from its problems', () => {
    const error = new AppConfigError([
      { key: 'TZ', reason: 'must be UTC' },
      { key: 'PORT', reason: 'must be an integer number' },
      { key: 'TZ', reason: 'is set twice' },
    ]);
    expect(error.keys).toEqual(['PORT', 'TZ']);
    expect(error.problems).toHaveLength(3);
    expect(error.message).toBe(
      'TZ: must be UTC\nPORT: must be an integer number\nTZ: is set twice',
    );
  });
});

describe('BooleanConfigKey', () => {
  it('names the plain boolean keys only (checked by tsc)', () => {
    const flag = (key: BooleanConfigKey): BooleanConfigKey => key;
    const config = loadAppConfig({});
    expect(config[flag('AUTH_ALLOW_PUBLIC_REGISTRATION')]).toBe(false);
    expect(config[flag('REALTIME_FEED_ENABLED')]).toBe(true);
    // @ts-expect-error PORT is a number, not a flag
    expect(flag('PORT')).toBe('PORT');
    // @ts-expect-error FORGE_SWAGGER can be null (unset: decided by NODE_ENV)
    expect(flag('FORGE_SWAGGER')).toBe('FORGE_SWAGGER');
  });
});

describe('configDefaults', () => {
  it('renders each non-secret default as .env text and leaves secrets out', () => {
    const defaults = configDefaults();
    expect(defaults).toMatchObject({
      PORT: '4004',
      DB_SSL: 'false',
      DB_RLS_TENANT_BINDING: 'true',
      DB_SCHEMA: '',
      JWT_ACCESS_TTL: '15m',
    });
    for (const key of SECRET_KEYS) expect(defaults).not.toHaveProperty(key);
  });
});

describe('appConfig', () => {
  const saved = process.env;
  afterEach(() => {
    process.env = saved;
  });

  it('loads .env and validates once, then returns the same object', async () => {
    process.env = { NODE_ENV: 'test', JWT_SECRET: 'x'.repeat(32) };
    await jest.isolateModulesAsync(async () => {
      const dotenv = await import('dotenv');
      const { appConfig } = await import('./app-config');
      const first = appConfig();
      expect(appConfig()).toBe(first);
      expect(jest.mocked(dotenv.config)).toHaveBeenCalledTimes(1);
      expect(first.NODE_ENV).toBe('test');
    });
  });

  it('re-reads the environment after resetAppConfigForTests() without loading .env again', async () => {
    process.env = { NODE_ENV: 'test', JWT_SECRET: 'x'.repeat(32) };
    await jest.isolateModulesAsync(async () => {
      const dotenv = await import('dotenv');
      jest.mocked(dotenv.config).mockClear();
      const { appConfig, resetAppConfigForTests } = await import(
        './app-config'
      );
      expect(appConfig().EXPORT_PAGE_SIZE).toBe(200);
      process.env.EXPORT_PAGE_SIZE = '7';
      expect(appConfig().EXPORT_PAGE_SIZE).toBe(200); // memoised
      resetAppConfigForTests();
      expect(appConfig().EXPORT_PAGE_SIZE).toBe(7);
      expect(jest.mocked(dotenv.config)).toHaveBeenCalledTimes(1);
    });
  });

  it('logs one warning when the development JWT_SECRET fallback is used', async () => {
    process.env = { NODE_ENV: 'development' };
    await jest.isolateModulesAsync(async () => {
      const { Logger } = await import('@nestjs/common');
      const warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      const { appConfig } = await import('./app-config');
      appConfig();
      appConfig();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(/^JWT_SECRET /);
    });
  });

  it('does not warn about the JWT_SECRET fallback in test runs', async () => {
    process.env = { NODE_ENV: 'test' };
    await jest.isolateModulesAsync(async () => {
      const { Logger } = await import('@nestjs/common');
      const warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      const { appConfig } = await import('./app-config');
      expect(appConfig().JWT_SECRET).toBe('changeme');
      expect(warn).not.toHaveBeenCalled();
    });
  });

  it('warns once when the retired PERIOD_SAMPLE_CAP is still set (5.13a)', async () => {
    process.env = { NODE_ENV: 'test', PERIOD_SAMPLE_CAP: '50000' };
    await jest.isolateModulesAsync(async () => {
      const { Logger } = await import('@nestjs/common');
      const warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      const { appConfig, resetAppConfigForTests } = await import(
        './app-config'
      );
      appConfig();
      resetAppConfigForTests();
      appConfig();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(
        /^PERIOD_SAMPLE_CAP is no longer read/,
      );
    });
  });
});
