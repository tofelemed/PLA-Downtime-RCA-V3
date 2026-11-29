import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { AppConfig, appConfig } from '../config/app-config';
import { pinProcessTimeZone } from '../config/process-time-zone';
import {
  dbMigrationsDir,
  dbSsl,
  dbUser,
  sessionPoolOptions,
} from './connection-env';
import { SlowQueryLogger } from './slow-query.logger';

// The TypeORM CLI and the maintenance scripts load this file without going through main.ts / worker.ts:
// pin the process to UTC before any options are built or a connection opens (A07).
pinProcessTimeZone();

// Globs are anchored on this file so they work from src/database (ts-node, Jest) and dist/src/database
// (compiled) alike. Forward slashes keep them valid on Windows as well as Linux.
const here = __dirname.replace(/\\/g, '/');

/**
 * Single source of truth for the database connection, shared by the Nest application
 * (TypeOrmModule.forRoot) and the TypeORM CLI (migration:generate/run/revert/show). The configuration
 * (`appConfig()`) loads `.env` from the working directory (server/pro-act-backend) for the CLI as well.
 *
 * Schema changes are migrations under src/database/migrations; `synchronize` stays off everywhere.
 */
export function dataSourceOptionsFrom(
  config: AppConfig = appConfig(),
): DataSourceOptions {
  return {
    type: 'postgres',
    host: config.DB_HOST,
    port: config.DB_PORT,
    username: dbUser(config),
    password: config.DB_PASSWORD,
    database: config.DB_NAME,
    ssl: dbSsl(config),
    extra: sessionPoolOptions(config),
    entities: [`${here}/../**/*.entity{.ts,.js}`],
    migrations: [`${dbMigrationsDir(config, `${here}/migrations`)}/*{.ts,.js}`],
    synchronize: false,
    logging: config.DB_LOGGING,
  };
}

export const dataSourceOptions: DataSourceOptions = dataSourceOptionsFrom();

export const AppDataSource = new DataSource(dataSourceOptions);

/**
 * Connection settings of the long-running API and worker processes (plan 3.11, ENGINEERING_STANDARDS):
 * pool size `DB_POOL_MAX` (10), `statement_timeout` `DB_STATEMENT_TIMEOUT_MS` (30 s), connect timeout
 * `DB_CONNECT_TIMEOUT_MS` (10 s), slow-query warning above `DB_SLOW_QUERY_MS` (500 ms). Migrations and
 * CLIs keep `dataSourceOptions` (no statement timeout: a backfill may legitimately run longer).
 */
export function runtimeDataSourceOptions(
  config: AppConfig = appConfig(),
): DataSourceOptions {
  return {
    ...dataSourceOptionsFrom(config),
    migrationsRun: false,
    maxQueryExecutionTime: config.DB_SLOW_QUERY_MS,
    logger: new SlowQueryLogger(config.DB_LOGGING),
    extra: {
      ...sessionPoolOptions(config),
      max: config.DB_POOL_MAX,
      statement_timeout: config.DB_STATEMENT_TIMEOUT_MS,
      connectionTimeoutMillis: config.DB_CONNECT_TIMEOUT_MS,
    },
  };
}
