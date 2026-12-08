import { Logger } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { ValidationError, validateSync } from 'class-validator';
import * as dotenv from 'dotenv';
import { AuthConfig, JWT_SECRET_FALLBACK } from './schema/auth.config';
import { CalendarConfig } from './schema/calendar.config';
import { DatabaseConfig } from './schema/database.config';
import { ExportsConfig } from './schema/exports.config';
import { HttpConfig } from './schema/http.config';
import { IntakeConfig } from './schema/intake.config';
import { JobsConfig } from './schema/jobs.config';
import { MqttConfig } from './schema/mqtt.config';
import { RealtimeConfig } from './schema/realtime.config';
import { RetentionConfig } from './schema/retention.config';

/**
 * The one configuration of the backend API and worker (04 fix plan 0.5). Every operational setting is a
 * flat env key on one of the schema classes, with its default assigned once on the property and documented
 * in the repository's `.env.example` (section "Application (backend API + worker)"). `appConfig()` reads
 * the environment once; the entry points refuse to start (exit code 78) on an `AppConfigError`, which
 * names every invalid key. Plant business rules are not here: they are versioned plant settings in the DB.
 */
export type AppConfig = DatabaseConfig &
  HttpConfig &
  AuthConfig &
  JobsConfig &
  IntakeConfig &
  MqttConfig &
  RetentionConfig &
  ExportsConfig &
  RealtimeConfig &
  CalendarConfig;

/** The `AppConfig` keys whose value is a plain boolean (flags such as `AUTH_ALLOW_PUBLIC_REGISTRATION`). */
export type BooleanConfigKey = {
  [K in keyof AppConfig]: AppConfig[K] extends boolean ? K : never;
}[keyof AppConfig];

const SECRET_KEY_LIST = [
  'DB_PASSWORD',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'CREDENTIAL_ENCRYPTION_KEY',
  'CREDENTIAL_ENCRYPTION_KEYS',
] as const satisfies ReadonlyArray<keyof AppConfig>;

/** Every credential key: listed in `.env.example` without a value and never echoed in an error. */
export const SECRET_KEYS: readonly string[] = SECRET_KEY_LIST;

export interface ConfigProblem {
  key: string;
  reason: string;
}

/** An invalid configuration: one `KEY: reason` line per problem. */
export class AppConfigError extends Error {
  readonly problems: ReadonlyArray<ConfigProblem>;
  /** the problems' keys, sorted and unique */
  readonly keys: string[];

  constructor(problems: ReadonlyArray<ConfigProblem>) {
    super(problems.map(({ key, reason }) => `${key}: ${reason}`).join('\n'));
    this.name = 'AppConfigError';
    this.problems = problems;
    this.keys = [...new Set(problems.map(({ key }) => key))].sort();
  }
}

const SCHEMA: ReadonlyArray<new () => object> = [
  DatabaseConfig,
  HttpConfig,
  AuthConfig,
  JobsConfig,
  IntakeConfig,
  MqttConfig,
  RetentionConfig,
  ExportsConfig,
  RealtimeConfig,
  CalendarConfig,
];

const MIN_PRODUCTION_SECRET_LENGTH = 32;
/** When the type check fails (NaN, `'maybe'`), the range messages would only repeat it. */
const TYPE_CONSTRAINTS = ['isInt', 'isBoolean'];

type RawSection = Record<string, string | undefined>;

/** Secrets are used exactly as given (a password may start or end with a space), JWT_SECRET excepted. */
const UNTRIMMED_KEYS: readonly string[] = SECRET_KEYS.filter(
  (key) => key !== 'JWT_SECRET',
);

/** The trimmed value of `key` (secrets: as given); empty or blank = unset, so the property default applies. */
function envValue(env: NodeJS.ProcessEnv, key: string): string | undefined {
  const raw = env[key];
  const value = UNTRIMMED_KEYS.includes(key) ? raw : raw?.trim();
  return value ? value : undefined;
}

function reasonOf(error: ValidationError, raw: RawSection): string {
  const key = error.property;
  const constraints = error.constraints ?? {};
  const typeFailure = TYPE_CONSTRAINTS.map((name) => constraints[name]).find(
    Boolean,
  );
  const reason = (typeFailure ? [typeFailure] : Object.values(constraints))
    .map((m) => (m.startsWith(`${key} `) ? m.slice(key.length + 1) : m))
    .join('; ');
  const value = raw[key];
  if (value === undefined || SECRET_KEYS.includes(key)) return reason;
  return `${reason} (got "${value}")`;
}

function loadSection(
  schema: new () => object,
  env: NodeJS.ProcessEnv,
  problems: ConfigProblem[],
): object {
  const raw: RawSection = Object.fromEntries(
    Object.keys(new schema()).map((key) => [key, envValue(env, key)]),
  );
  const section = plainToInstance(schema, raw, { exposeDefaultValues: true });
  for (const error of validateSync(section)) {
    problems.push({ key: error.property, reason: reasonOf(error, raw) });
  }
  return section;
}

/** Production never signs tokens with a missing, default or short secret. */
function productionSecretProblems(config: AppConfig): ConfigProblem[] {
  if (config.NODE_ENV !== 'production') return [];
  const secret = config.JWT_SECRET;
  const strong =
    secret !== JWT_SECRET_FALLBACK &&
    secret.length >= MIN_PRODUCTION_SECRET_LENGTH;
  if (strong) return [];
  const reason = `must be set to at least ${MIN_PRODUCTION_SECRET_LENGTH} characters, not "${JWT_SECRET_FALLBACK}", when NODE_ENV=production`;
  return [{ key: 'JWT_SECRET', reason }];
}

/** The in-memory rate limit is split over the API processes: each one needs at least one request per window. */
function replicaProblems(config: AppConfig): ConfigProblem[] {
  if (config.API_REPLICAS <= config.THROTTLE_LIMIT) return [];
  const reason = `must not exceed THROTTLE_LIMIT (${config.THROTTLE_LIMIT}): each API process enforces THROTTLE_LIMIT / API_REPLICAS`;
  return [{ key: 'API_REPLICAS', reason }];
}

const byKey = (a: ConfigProblem, b: ConfigProblem): number =>
  a.key < b.key ? -1 : a.key > b.key ? 1 : 0;

/** Validates `env` against the schema (pure: empty = unset); throws `AppConfigError` naming every invalid key. */
export function loadAppConfig(env: NodeJS.ProcessEnv): AppConfig {
  const problems: ConfigProblem[] = [];
  const sections = SCHEMA.map((schema) => loadSection(schema, env, problems));
  const config = Object.assign({}, ...sections) as AppConfig;
  problems.push(...productionSecretProblems(config));
  problems.push(...replicaProblems(config));
  if (problems.length > 0) throw new AppConfigError(problems.sort(byKey));
  return Object.freeze(config);
}

/** A schema default as `.env` text: null = empty. */
function envText(value: unknown): string {
  if (value === null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  throw new Error(`Unsupported configuration default: ${typeof value}`);
}

/** Each non-secret key's default as `.env.example` text. */
export function configDefaults(): Record<string, string> {
  const defaults: Record<string, string> = {};
  for (const schema of SCHEMA) {
    const instance = new schema() as Record<string, unknown>;
    for (const [key, value] of Object.entries(instance)) {
      if (!SECRET_KEYS.includes(key)) defaults[key] = envText(value);
    }
  }
  return defaults;
}

/** Development runs only: test runs use the fallback on purpose and reload the configuration often. */
function warnOnDevelopmentFallback(config: AppConfig): void {
  if (config.JWT_SECRET !== JWT_SECRET_FALLBACK) return;
  if (config.NODE_ENV === 'test') return;
  new Logger('Config').warn(
    'JWT_SECRET is not set: tokens are signed with the development fallback (start-up refuses it when NODE_ENV=production)',
  );
}

/** Keys no longer read, with what replaced them; a deployment still setting one is told once. */
const RETIRED_KEYS: Readonly<Record<string, string>> = {
  PERIOD_SAMPLE_CAP:
    'PERIOD_SAMPLE_CAP is no longer read (5.13a): samples are read in pages of PERIOD_SAMPLE_PAGE_SIZE up to PERIOD_SAMPLE_MAX_TOTAL',
};
let retiredWarned = false;

/** One warning per process for each retired key still set in the environment. */
function warnOnRetiredKeys(env: NodeJS.ProcessEnv): void {
  if (retiredWarned) return;
  retiredWarned = true;
  for (const [key, message] of Object.entries(RETIRED_KEYS)) {
    if (env[key]?.trim()) new Logger('Config').warn(message);
  }
}

let loaded: AppConfig | undefined;
let dotenvLoaded = false;

/** The process configuration: `.env` (working directory) and the environment, read and validated once. */
export function appConfig(): AppConfig {
  if (loaded) return loaded;
  if (!dotenvLoaded) {
    dotenv.config({ quiet: true });
    dotenvLoaded = true;
  }
  const config = loadAppConfig(process.env);
  warnOnDevelopmentFallback(config);
  warnOnRetiredKeys(process.env);
  loaded = config;
  return loaded;
}

/**
 * Tests only: drops the memoised configuration, so the next `appConfig()` validates `process.env` again
 * (`.env` is not loaded a second time, so a key a test deleted stays deleted). Call it after changing
 * `process.env` and again after restoring it.
 */
export function resetAppConfigForTests(): void {
  loaded = undefined;
}
