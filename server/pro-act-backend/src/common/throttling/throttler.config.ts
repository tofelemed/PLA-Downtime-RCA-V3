import { ThrottlerModuleOptions } from '@nestjs/throttler';
import { AppConfig, appConfig } from '../../config/app-config';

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
