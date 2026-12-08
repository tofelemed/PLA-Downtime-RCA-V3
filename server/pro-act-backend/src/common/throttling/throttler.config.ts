import {
  ThrottlerModuleOptions,
  ThrottlerOptions,
  ThrottlerStorage,
  ThrottlerStorageService,
} from '@nestjs/throttler';
import { DataSource } from 'typeorm';
import { AppConfig, appConfig } from '../../config/app-config';
import { PostgresThrottlerStorage } from './postgres-throttler-storage';
import { RoutingThrottlerStorage } from './routing-throttler-storage';

/** Global rate limit: `THROTTLE_LIMIT` requests per `THROTTLE_TTL_MS` window, per user (or per IP when anonymous). */
export function throttlerOptionsFromEnv(
  config: Pick<AppConfig, 'THROTTLE_TTL_MS' | 'THROTTLE_LIMIT'> = appConfig(),
): ThrottlerModuleOptions {
  return {
    throttlers: [
      {
        name: 'default',
        ttl: config.THROTTLE_TTL_MS,
        limit: config.THROTTLE_LIMIT,
      },
    ],
  };
}

/**
 * The module options of the API: the configured limit, with `@SharedRateLimit()` keys counted in Postgres
 * (shared by every API process) and every other key in process memory (multi-process API, 8 Dec 2026).
 */
export function throttlerModuleOptions(
  dataSource: DataSource,
  config: Pick<AppConfig, 'THROTTLE_TTL_MS' | 'THROTTLE_LIMIT'> = appConfig(),
): { throttlers: ThrottlerOptions[]; storage: ThrottlerStorage } {
  const { throttlers } = throttlerOptionsFromEnv(config) as {
    throttlers: ThrottlerOptions[];
  };
  return {
    throttlers,
    storage: new RoutingThrottlerStorage(
      new ThrottlerStorageService(),
      new PostgresThrottlerStorage(dataSource),
    ),
  };
}
