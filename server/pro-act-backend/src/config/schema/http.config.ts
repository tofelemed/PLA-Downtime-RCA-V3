import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { EnvBoolean, EnvInt, EnvLowercase } from './env-parsers';

export const NODE_ENVS = ['development', 'production', 'test'] as const;
export type NodeEnv = (typeof NODE_ENVS)[number];

/** HTTP server of the API process: port, CORS, proxy, rate limits, Swagger, metrics, build info. */
export class HttpConfig {
  /** any case (`Production` = `production`) */
  @EnvLowercase()
  @IsIn(NODE_ENVS)
  NODE_ENV: NodeEnv = 'development';

  /** CLAUDE.md: the API runs on 4004 */
  @EnvInt()
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 4004;

  /** production browser origins, comma-separated; null = every origin */
  @IsOptional()
  @IsString()
  CORS_ORIGIN: string | null = null;

  /** Express `trust proxy`: true/false, a hop count or addresses; null = no proxy trusted */
  @IsOptional()
  @IsString()
  TRUST_PROXY: string | null = null;

  /** above the proxy's idle timeout (perf audit P14) */
  @EnvInt()
  @IsInt()
  @Min(1)
  HTTP_KEEP_ALIVE_TIMEOUT_MS = 65_000;

  /** Swagger UI on/off; null = on outside production, off in production */
  @IsOptional()
  @EnvBoolean()
  @IsBoolean()
  FORGE_SWAGGER: boolean | null = null;

  /** Prometheus metrics port; null = no metrics */
  @IsOptional()
  @EnvInt()
  @IsInt()
  @Min(1)
  @Max(65535)
  METRICS_PORT: number | null = null;

  @EnvInt()
  @IsInt()
  @Min(1)
  THROTTLE_TTL_MS = 60_000;

  @EnvInt()
  @IsInt()
  @Min(1)
  THROTTLE_LIMIT = 300;

  /**
   * Number of API processes behind the proxy (multi-process API, 8 Dec 2026). Routes counted in process
   * memory enforce THROTTLE_LIMIT / API_REPLICAS each, so the processes together stay within the limit;
   * `@SharedRateLimit()` routes count in one shared bucket with the full limit.
   */
  @EnvInt()
  @IsInt()
  @Min(1)
  API_REPLICAS = 1;

  @IsString()
  APP_VERSION = 'dev';

  @IsString()
  GIT_COMMIT = 'unknown';
}
