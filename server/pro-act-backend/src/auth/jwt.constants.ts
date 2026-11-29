import { appConfig } from '../config/app-config';

/**
 * JWT signing key of access tokens, from the configuration (trimmed there), so signing and verification
 * use the EXACT same secret value.
 */
export function jwtSecret(): string {
  return appConfig().JWT_SECRET;
}
