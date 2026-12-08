import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { EnvBoolean, EnvInt } from './env-parsers';

/** Postgres connection of the API, the worker and the migration CLI (TF-PREP-001 §4.2, plan 3.11). */
export class DatabaseConfig {
  @IsString()
  DB_HOST = 'localhost';

  @EnvInt()
  @IsInt()
  @Min(1)
  @Max(65535)
  DB_PORT = 5432;

  /** deployment login role; wins over `DB_USERNAME` when set */
  @IsOptional()
  @IsString()
  DB_USER: string | null = null;

  @IsString()
  DB_USERNAME = 'postgres';

  @IsString()
  DB_PASSWORD = '';

  @IsString()
  DB_NAME = 'traverse_forge';

  /** session `search_path` (production: `forge`); null keeps the server's default schema */
  @IsOptional()
  @Matches(/^[a-z_][a-z0-9_]*$/, {
    message: 'must be a lowercase identifier ([a-z_][a-z0-9_]*)',
  })
  @MaxLength(63)
  DB_SCHEMA: string | null = null;

  /** TLS with certificate check; a private CA is trusted through NODE_EXTRA_CA_CERTS */
  @EnvBoolean()
  @IsBoolean()
  DB_SSL = false;

  @EnvInt()
  @IsInt()
  @Min(1)
  DB_POOL_MAX = 10;

  @EnvInt()
  @IsInt()
  @Min(1)
  DB_STATEMENT_TIMEOUT_MS = 30_000;

  @EnvInt()
  @IsInt()
  @Min(1)
  DB_CONNECT_TIMEOUT_MS = 10_000;

  @EnvInt()
  @IsInt()
  @Min(1)
  DB_SLOW_QUERY_MS = 500;

  @EnvBoolean()
  @IsBoolean()
  DB_LOGGING = false;

  /** apply pending migrations before the API starts */
  @EnvBoolean()
  @IsBoolean()
  DB_MIGRATIONS_RUN = false;

  /** how long a boot migration run waits for another process's run (advisory lock) before failing */
  @EnvInt()
  @IsInt()
  @Min(1)
  DB_MIGRATION_LOCK_TIMEOUT_MS = 600_000;

  /** another migrations folder (baseline exporter); null = src/database/migrations */
  @IsOptional()
  @IsString()
  DB_MIGRATIONS_DIR: string | null = null;

  /** row-level security: bind each request to its tenants (owner decision 2026-10-10) */
  @EnvBoolean()
  @IsBoolean()
  DB_RLS_TENANT_BINDING = true;
}
