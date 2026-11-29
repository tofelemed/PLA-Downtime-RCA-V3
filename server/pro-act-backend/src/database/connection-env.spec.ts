import { loadAppConfig } from '../config/app-config';
import {
  dbMigrationsDir,
  dbSsl,
  dbUser,
  schemaPoolOptions,
} from './connection-env';
import { dataSourceOptionsFrom, runtimeDataSourceOptions } from './data-source';

const config = (env: NodeJS.ProcessEnv) => loadAppConfig(env);

describe('database connection settings from the configuration (TF-PREP-001 §4.2)', () => {
  it('prefers DB_USER over DB_USERNAME and falls back to postgres', () => {
    expect(dbUser(config({ DB_USER: 'forge', DB_USERNAME: 'old' }))).toBe(
      'forge',
    );
    expect(dbUser(config({ DB_USERNAME: 'old' }))).toBe('old');
    expect(dbUser(config({}))).toBe('postgres');
  });

  it('sets the search_path only when DB_SCHEMA is given', () => {
    expect(schemaPoolOptions(config({}))).toEqual({});
    expect(schemaPoolOptions(config({ DB_SCHEMA: 'forge' }))).toEqual({
      options: '-c search_path=forge',
    });
  });

  it('rejects a schema name that is not a plain identifier', () => {
    expect(() => config({ DB_SCHEMA: 'forge; drop' })).toThrow(/DB_SCHEMA/);
    expect(() => config({ DB_SCHEMA: 'Forge' })).toThrow(/DB_SCHEMA/);
  });

  it('maps DB_SSL to the pg ssl option', () => {
    expect(dbSsl(config({}))).toBe(false);
    expect(dbSsl(config({ DB_SSL: 'true' }))).toEqual({
      rejectUnauthorized: true,
    });
    expect(() => config({ DB_SSL: 'yes' })).toThrow(/DB_SSL/);
  });

  it('carries schema and TLS into both the base and the runtime options', () => {
    const env = config({
      DB_SCHEMA: 'forge',
      DB_SSL: 'true',
      DB_POOL_MAX: '7',
    });
    const base = dataSourceOptionsFrom(env) as unknown as {
      ssl: unknown;
      extra: Record<string, unknown>;
      database: string;
    };
    expect(base.ssl).toEqual({ rejectUnauthorized: true });
    expect(base.extra).toEqual({ options: '-c search_path=forge' });
    expect(base.database).toBe('traverse_forge');
    const runtime = runtimeDataSourceOptions(env) as unknown as {
      extra: Record<string, unknown>;
    };
    expect(runtime.extra).toMatchObject({
      options: '-c search_path=forge',
      max: 7,
    });
  });

  it('keeps DB_PASSWORD exactly as given', () => {
    const options = dataSourceOptionsFrom(
      config({ DB_PASSWORD: ' pass word ' }),
    ) as unknown as { password: string };
    expect(options.password).toBe(' pass word ');
  });

  it('dbMigrationsDir falls back to the given directory', () => {
    expect(
      dbMigrationsDir(config({}), '/app/dist/src/database/migrations'),
    ).toBe('/app/dist/src/database/migrations');
  });

  it('dbMigrationsDir takes DB_MIGRATIONS_DIR with forward slashes and no trailing slash', () => {
    expect(
      dbMigrationsDir(config({ DB_MIGRATIONS_DIR: 'C:\\tmp\\mig\\' }), '/x'),
    ).toBe('C:/tmp/mig');
  });
});
