import { AppConfig, appConfig } from '../../config/app-config';

/**
 * Whether the API reference (Swagger UI at /api and /api/docs/v2) is served. `FORGE_SWAGGER=true|false`
 * decides; unset, it is on outside production and off in production (the UI needs no sign-in).
 */
export function swaggerEnabled(
  config: Pick<AppConfig, 'FORGE_SWAGGER' | 'NODE_ENV'> = appConfig(),
): boolean {
  return config.FORGE_SWAGGER ?? config.NODE_ENV !== 'production';
}
