import { AppConfig } from '../config/app-config';

/**
 * Connection settings beyond host/port/name (TF-PREP-001 §4.2): the login role, the application schema
 * and TLS, from the configuration (validated there). Shared by the app, the worker and the migration CLI.
 */

/** `DB_USER` (deployment name) wins over the older `DB_USERNAME` (default `postgres`). */
export function dbUser(
  config: Pick<AppConfig, 'DB_USER' | 'DB_USERNAME'>,
): string {
  return config.DB_USER || config.DB_USERNAME;
}

/** pg pool options carrying the schema (`-c search_path=…`); empty when `DB_SCHEMA` is unset. */
export function schemaPoolOptions(config: Pick<AppConfig, 'DB_SCHEMA'>): {
  options?: string;
} {
  const schema = config.DB_SCHEMA;
  return schema ? { options: `-c search_path=${schema}` } : {};
}

/**
 * `DB_SSL`: false = plain, true = TLS with certificate check. A server certificate from a private CA is
 * trusted through Node's `NODE_EXTRA_CA_CERTS`, never by switching the check off.
 */
export function dbSsl(
  config: Pick<AppConfig, 'DB_SSL'>,
): false | { rejectUnauthorized: true } {
  return config.DB_SSL ? { rejectUnauthorized: true } : false;
}

/**
 * `DB_MIGRATIONS_DIR` redirects the migrations glob to another folder (the baseline exporter copies a subset
 * of migration files there). Returned with forward slashes and no trailing slash, as TypeORM globs need.
 */
export function dbMigrationsDir(
  config: Pick<AppConfig, 'DB_MIGRATIONS_DIR'>,
  fallback: string,
): string {
  const dir = config.DB_MIGRATIONS_DIR;
  if (!dir) return fallback;
  return dir.replace(/\\/g, '/').replace(/\/+$/, '');
}
