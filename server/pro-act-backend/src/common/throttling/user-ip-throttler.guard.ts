import { Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerRequest,
  ThrottlerStorage,
} from '@nestjs/throttler';
import { appConfig } from '../../config/app-config';
import {
  isSharedRateLimitRoute,
  perProcessLimit,
  SHARED_KEY_PREFIX,
} from './shared-rate-limit';

/**
 * Rate-limits per authenticated user (verified `sub` of the bearer token) and per IP for anonymous or
 * invalid tokens. Runs before JwtAuthGuard, so it verifies the token itself instead of reading `req.user`.
 *
 * Several API processes (security review 8 Dec 2026): a `@SharedRateLimit()` route (sign-in, refresh,
 * registration) counts in one bucket shared by every process (key prefix → `RoutingThrottlerStorage` →
 * Postgres), with the full limit; every other route counts in process memory with the limit divided by
 * `API_REPLICAS`, so the processes together never allow more than the configured limit.
 */
@Injectable()
export class UserIpThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storage: ThrottlerStorage,
    reflector: Reflector,
    private readonly jwtService: JwtService,
  ) {
    super(options, storage, reflector);
  }

  protected handleRequest(props: ThrottlerRequest): Promise<boolean> {
    if (isSharedRateLimitRoute(this.reflector, props.context)) {
      const { generateKey } = props;
      return super.handleRequest({
        ...props,
        generateKey: (context, tracker, name) =>
          `${SHARED_KEY_PREFIX}${generateKey(context, tracker, name)}`,
      });
    }
    return super.handleRequest({
      ...props,
      limit: perProcessLimit(props.limit, appConfig().API_REPLICAS),
    });
  }

  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    const subject = this.verifiedSubject(req.headers);
    if (subject) {
      return `user:${subject}`;
    }
    return `ip:${await super.getTracker(req)}`;
  }

  private verifiedSubject(headers: unknown): string | null {
    const authorization = (headers as Record<string, unknown> | undefined)
      ?.authorization;
    if (
      typeof authorization !== 'string' ||
      !authorization.startsWith('Bearer ')
    ) {
      return null;
    }
    try {
      const payload = this.jwtService.verify<{ sub?: unknown }>(
        authorization.slice(7).trim(),
      );
      return typeof payload.sub === 'string' ? payload.sub : null;
    } catch {
      return null;
    }
  }
}
