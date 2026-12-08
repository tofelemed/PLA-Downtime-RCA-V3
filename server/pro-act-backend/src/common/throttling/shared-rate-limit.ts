import { ExecutionContext, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ThrottlerStorage } from '@nestjs/throttler';

/** What a throttler store answers per hit (the record type is not exported by @nestjs/throttler). */
export type ThrottlerRecord = Awaited<
  ReturnType<ThrottlerStorage['increment']>
>;

export const SHARED_RATE_LIMIT_KEY = 'sharedRateLimit';

/** Prefix of the throttler keys counted in the store shared by every API process (`RoutingThrottlerStorage`). */
export const SHARED_KEY_PREFIX = 'shared:';

/**
 * Security-sensitive route (sign-in, token refresh, registration): its hits count in ONE bucket shared by
 * every API process (Postgres, `throttle_buckets`), so running several processes never multiplies the
 * brute-force allowance (multi-process API, security review 8 Dec 2026).
 */
export const SharedRateLimit = () => SetMetadata(SHARED_RATE_LIMIT_KEY, true);

export function isSharedRateLimitRoute(
  reflector: Reflector,
  context: ExecutionContext,
): boolean {
  return (
    reflector.getAllAndOverride<boolean>(SHARED_RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]) === true
  );
}

/**
 * The share of the configured limit one process enforces for the routes counted in process memory:
 * floor(limit / replicas), so the processes together never allow more than the configured limit. The
 * configuration refuses API_REPLICAS > THROTTLE_LIMIT, so the share is at least 1; the floor of 1 only
 * guards direct calls.
 */
export function perProcessLimit(limit: number, replicas: number): number {
  return Math.max(1, Math.floor(limit / Math.max(1, replicas)));
}
