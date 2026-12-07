import { DataSource, DataSourceOptions, QueryRunner } from 'typeorm';
import { migrationFiles, migrationFingerprint } from './migration-fingerprint';

type PostgresOptions = Extract<DataSourceOptions, { type: 'postgres' }>;

/** A `public` column that held the database's own name after the migrations ran. */
export interface DatabaseNameColumn {
  table: string;
  column: string;
}

/** Written as the template's database comment once the build has finished. */
export interface TemplateMarker {
  ready: true;
  fingerprint: string;
  builtAt: string;
  migrations: number;
  databaseNameColumns: DatabaseNameColumn[];
}

/** The template of one migration set: connection settings, migration files, fingerprint and name. */
export interface TemplateSpec {
  options: PostgresOptions;
  files: string[];
  fingerprint: string;
  name: string;
}

/** Anything that runs SQL: a DataSource or a QueryRunner. */
interface Queryable {
  query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

export const TEMPLATE_NAME_PATTERN = /^proact_tpl_[0-9a-f]{12}_test$/;
/** Session advisory lock that serialises builds and prunes on the server (the ASCII bytes of "proact"). */
const BUILD_LOCK_KEY = '123636797236084';
const TEMPLATES_KEPT = 8;
const MISSING_DATABASE = '3D000';
/** CREATE DATABASE ... TEMPLATE while another session (a prune) still touches the template. */
const OBJECT_IN_USE = '55006';
const MAINTENANCE_DATABASE = 'postgres';
const TEXT_COLUMNS = `
  SELECT c.table_name AS "table", c.column_name AS "column"
    FROM information_schema.columns c
    JOIN pg_namespace n ON n.nspname = c.table_schema
    JOIN pg_class k ON k.relnamespace = n.oid AND k.relname = c.table_name
   WHERE c.table_schema = 'public' AND k.relkind IN ('r', 'p') AND NOT k.relispartition
     AND c.data_type IN ('text', 'character varying', 'name') AND c.is_generated = 'NEVER'
   ORDER BY 1, 2`;

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function quoteLiteral(text: string): string {
  return `'${text.replace(/'/g, "''")}'`;
}

async function rows<T>(
  source: Queryable,
  sql: string,
  parameters: unknown[] = [],
): Promise<T[]> {
  return (await source.query(sql, parameters)) as T[];
}

function hasCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === code
  );
}

function isClass(value: unknown): value is new () => unknown {
  return typeof value === 'function';
}

/** The template for the migrations the given connection settings load. */
export function templateFor(options: PostgresOptions): TemplateSpec {
  const fingerprint = migrationFingerprint(options.migrations);
  return {
    options,
    files: migrationFiles(options.migrations),
    fingerprint,
    name: `proact_tpl_${fingerprint}_test`,
  };
}

function parseMarker(comment: string | null): TemplateMarker | null {
  if (!comment) return null;
  let value: unknown;
  try {
    value = JSON.parse(comment);
  } catch {
    return null;
  }
  return isMarker(value) ? value : null;
}

function isMarker(value: unknown): value is TemplateMarker {
  if (typeof value !== 'object' || value === null) return false;
  const marker = value as Record<string, unknown>;
  return (
    marker.ready === true &&
    typeof marker.fingerprint === 'string' &&
    typeof marker.builtAt === 'string' &&
    typeof marker.migrations === 'number' &&
    Array.isArray(marker.databaseNameColumns) &&
    marker.databaseNameColumns.every(isDatabaseNameColumn)
  );
}

function isDatabaseNameColumn(value: unknown): value is DatabaseNameColumn {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.table === 'string' && typeof entry.column === 'string';
}

/** The ready marker of a template (`pg_database` is shared: any connection can read it); null if not ready. */
export async function readTemplateMarker(
  source: Queryable,
  name: string,
): Promise<TemplateMarker | null> {
  const [row] = await rows<{ comment: string | null }>(
    source,
    `SELECT shobj_description(oid, 'pg_database') AS comment FROM pg_database WHERE datname = $1`,
    [name],
  );
  return row ? parseMarker(row.comment) : null;
}

async function databaseExists(
  runner: QueryRunner,
  name: string,
): Promise<boolean> {
  const found = await rows(
    runner,
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [name],
  );
  return found.length > 0;
}

async function dropTemplate(runner: QueryRunner, name: string): Promise<void> {
  if (!TEMPLATE_NAME_PATTERN.test(name)) {
    throw new Error(`Refusing to drop "${name}": not a template database.`);
  }
  await runner.query(
    `DROP DATABASE IF EXISTS ${quoteIdent(name)} WITH (FORCE)`,
  );
}

/** Columns of `public` tables in which some row holds `value` exactly. */
export async function columnsHolding(
  source: Queryable,
  value: string,
): Promise<DatabaseNameColumn[]> {
  const columns = await rows<DatabaseNameColumn>(source, TEXT_COLUMNS);
  const found: DatabaseNameColumn[] = [];
  for (const { table, column } of columns) {
    const hits = await rows(
      source,
      `SELECT 1 FROM "public".${quoteIdent(table)} WHERE ${quoteIdent(column)} = $1 LIMIT 1`,
      [value],
    );
    if (hits.length > 0) found.push({ table, column });
  }
  return found;
}

/**
 * The connection that migrates the template, with the migration classes already loaded: when a slow
 * build outlives a timed-out hook, Jest refuses every later `require`, and the build must still finish
 * (or fail) on its own. Migrations need no entity metadata.
 */
async function templateConnection(template: TemplateSpec): Promise<DataSource> {
  const modules = await Promise.all(
    template.files.map(
      (file) => import(file) as Promise<Record<string, unknown>>,
    ),
  );
  return new DataSource({
    ...template.options,
    database: template.name,
    entities: [],
    subscribers: [],
    migrations: modules.flatMap((exported) =>
      Object.values(exported).filter(isClass),
    ),
  });
}

/** Migrates the freshly created template exactly as a from-scratch start() does, then disconnects. */
async function migrateTemplate(
  connection: DataSource,
  template: TemplateSpec,
): Promise<Pick<TemplateMarker, 'migrations' | 'databaseNameColumns'>> {
  await connection.initialize();
  try {
    await connection.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await connection.query('DROP SCHEMA public CASCADE');
    await connection.query('CREATE SCHEMA public');
    const executed = await connection.runMigrations({ transaction: 'all' });
    if (executed.length !== template.files.length) {
      throw new Error(
        `${template.name}: ${executed.length} migrations ran for ${template.files.length} migration files; not marked ready.`,
      );
    }
    return {
      migrations: executed.length,
      databaseNameColumns: await columnsHolding(connection, template.name),
    };
  } finally {
    await connection.destroy();
  }
}

/** Keeps the newest ready templates; drops older ones and any never marked ready (abandoned builds). */
async function pruneTemplates(runner: QueryRunner): Promise<void> {
  const found = await rows<{ name: string; comment: string | null }>(
    runner,
    `SELECT datname AS name, shobj_description(oid, 'pg_database') AS comment
       FROM pg_database WHERE datname ~ $1`,
    [TEMPLATE_NAME_PATTERN.source],
  );
  const templates = found
    .filter((row) => TEMPLATE_NAME_PATTERN.test(row.name))
    .map((row) => ({
      name: row.name,
      builtAt: parseMarker(row.comment)?.builtAt,
    }));
  const ready = templates
    .filter((template) => template.builtAt !== undefined)
    .sort((a, b) => ((a.builtAt ?? '') < (b.builtAt ?? '') ? 1 : -1));
  const abandoned = templates.filter(
    (template) => template.builtAt === undefined,
  );
  for (const { name } of [...abandoned, ...ready.slice(TEMPLATES_KEPT)]) {
    await dropTemplate(runner, name);
  }
}

/** Builds the template under the build lock: create, migrate, mark ready, close to connections, prune. */
async function buildTemplate(
  runner: QueryRunner,
  template: TemplateSpec,
  connection: DataSource,
): Promise<TemplateMarker> {
  // under the lock, a template that exists but is not ready is an abandoned build
  if (await databaseExists(runner, template.name)) {
    await dropTemplate(runner, template.name);
  }
  process.stderr.write(
    `[integration] ${new Date().toISOString()} building template database ${template.name}: ` +
      'every migration runs once; later files copy it in seconds\n',
  );
  await runner.query(`CREATE DATABASE ${quoteIdent(template.name)}`);
  const migrated = await migrateTemplate(connection, template);
  const marker: TemplateMarker = {
    ready: true,
    fingerprint: template.fingerprint,
    builtAt: new Date().toISOString(),
    ...migrated,
  };
  await runner.query(
    `COMMENT ON DATABASE ${quoteIdent(template.name)} IS ${quoteLiteral(JSON.stringify(marker))}`,
  );
  await runner.query(
    `ALTER DATABASE ${quoteIdent(template.name)} ALLOW_CONNECTIONS false`,
  );
  await pruneTemplates(runner);
  return marker;
}

async function readyMarker(
  runner: QueryRunner,
  template: TemplateSpec,
): Promise<TemplateMarker | null> {
  const marker = await readTemplateMarker(runner, template.name);
  const complete =
    marker?.fingerprint === template.fingerprint &&
    marker.migrations === template.files.length;
  return complete ? marker : null;
}

/** Makes sure the template exists and is ready; builds it (serialised across lanes) when it is not. */
async function ensureTemplate(
  runner: QueryRunner,
  template: TemplateSpec,
): Promise<TemplateMarker> {
  const ready = await readyMarker(runner, template);
  if (ready) return ready;
  const connection = await templateConnection(template);
  await runner.query('SELECT pg_advisory_lock($1::bigint)', [BUILD_LOCK_KEY]);
  try {
    return (
      (await readyMarker(runner, template)) ??
      (await buildTemplate(runner, template, connection))
    );
  } finally {
    await runner.query('SELECT pg_advisory_unlock($1::bigint)', [
      BUILD_LOCK_KEY,
    ]);
  }
}

async function copyDatabase(
  runner: QueryRunner,
  template: string,
  target: string,
): Promise<void> {
  await runner.query(
    `DROP DATABASE IF EXISTS ${quoteIdent(target)} WITH (FORCE)`,
  );
  await runner.query(
    `CREATE DATABASE ${quoteIdent(target)} TEMPLATE ${quoteIdent(template)}`,
  );
}

async function withMaintenanceSession<T>(
  options: PostgresOptions,
  work: (runner: QueryRunner) => Promise<T>,
): Promise<T> {
  const admin = new DataSource({
    ...options,
    database: MAINTENANCE_DATABASE,
    entities: [],
    migrations: [],
    subscribers: [],
  });
  await admin.initialize();
  const runner = admin.createQueryRunner();
  try {
    await runner.connect();
    return await work(runner);
  } finally {
    await runner.release();
    await admin.destroy();
  }
}

/**
 * Replaces `target` with a fresh copy of the template (built first when needed) through the `postgres`
 * maintenance database. The caller guards both names and holds no connection to `target`; `wanted()`
 * turns false when the suite stopped meanwhile (its hook timed out), and then nothing is copied over
 * the database a later suite may be using. A template pruned by another lane in between (3D000), or
 * still held by that lane's session (55006), is made again if needed and the copy retried once.
 */
export async function copyTemplate(
  template: TemplateSpec,
  target: string,
  wanted: () => boolean,
): Promise<TemplateMarker> {
  return withMaintenanceSession(template.options, async (runner) => {
    const copy = async (): Promise<TemplateMarker> => {
      const marker = await ensureTemplate(runner, template);
      if (!wanted()) {
        throw new Error(`Not copying ${template.name}: the suite stopped.`);
      }
      await copyDatabase(runner, template.name, target);
      return marker;
    };
    try {
      return await copy();
    } catch (error) {
      const retryable =
        hasCode(error, MISSING_DATABASE) || hasCode(error, OBJECT_IN_USE);
      if (!retryable) throw error;
      return copy();
    }
  });
}

/** In the copy, the columns that held the template's name get the copy's own name. */
export async function adoptDatabaseName(
  connection: DataSource,
  template: string,
  columns: DatabaseNameColumn[],
): Promise<void> {
  for (const { table, column } of columns) {
    await connection.query(
      `UPDATE "public".${quoteIdent(table)} SET ${quoteIdent(column)} = current_database()
        WHERE ${quoteIdent(column)} = $1`,
      [template],
    );
  }
}
