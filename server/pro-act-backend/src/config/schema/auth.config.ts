import { IsBoolean, IsOptional, IsString, Matches } from 'class-validator';
import { EnvBoolean } from './env-parsers';

/** Development-only JWT signing key; start-up refuses it when NODE_ENV=production. */
export const JWT_SECRET_FALLBACK = 'changeme';

/** `900`, `900s`, `15m`, `24h`, `7d`: a positive whole number with an optional unit. */
const DURATION = /^\d*[1-9]\d*\s*[smhd]?$/i;
const DURATION_MESSAGE =
  'must be a positive duration such as 900, 15m, 24h or 7d';

/** Sign-in tokens (D15), registration, stored connector credentials and outbound connector hosts. */
export class AuthConfig {
  /** access-token signing key: at least 32 characters in production */
  @IsString()
  JWT_SECRET = JWT_SECRET_FALLBACK;

  /** refresh-token signing key; null = derived from JWT_SECRET */
  @IsOptional()
  @IsString()
  JWT_REFRESH_SECRET: string | null = null;

  @Matches(DURATION, { message: DURATION_MESSAGE })
  JWT_ACCESS_TTL = '15m';

  @Matches(DURATION, { message: DURATION_MESSAGE })
  JWT_REFRESH_EXPIRATION = '7d';

  /** a refresh token presented again within this window (parallel tabs) forks instead of revoking */
  @Matches(DURATION, { message: DURATION_MESSAGE })
  JWT_REFRESH_REUSE_GRACE = '30s';

  /** POST /auth/register without a token (local development only) */
  @EnvBoolean()
  @IsBoolean()
  AUTH_ALLOW_PUBLIC_REGISTRATION = false;

  /** `enc:v1:` key of stored credentials; null = JWT_SECRET */
  @IsOptional()
  @IsString()
  CREDENTIAL_ENCRYPTION_KEY: string | null = null;

  /** named key ring `id:secret,id2:secret2` for rotation */
  @IsOptional()
  @IsString()
  CREDENTIAL_ENCRYPTION_KEYS: string | null = null;

  /** key id new values are written with; null = keep writing `enc:v1:` */
  @IsOptional()
  @IsString()
  CREDENTIAL_ENCRYPTION_KEY_ID: string | null = null;

  /** hosts connectors may call, comma-separated; null = no restriction (development only) */
  @IsOptional()
  @IsString()
  CONNECTOR_EGRESS_ALLOWLIST: string | null = null;
}
