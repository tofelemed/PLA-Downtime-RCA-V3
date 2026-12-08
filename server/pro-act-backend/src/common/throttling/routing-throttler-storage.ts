import { ThrottlerStorage } from '@nestjs/throttler';
import { SHARED_KEY_PREFIX, ThrottlerRecord } from './shared-rate-limit';

/**
 * Sends the keys of `@SharedRateLimit()` routes (prefixed by the guard) to the store shared by every API
 * process and every other key to this process's memory, which needs no database round trip per request.
 */
export class RoutingThrottlerStorage implements ThrottlerStorage {
  constructor(
    private readonly memory: ThrottlerStorage,
    private readonly shared: ThrottlerStorage,
  ) {}

  increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerRecord> {
    const store = key.startsWith(SHARED_KEY_PREFIX) ? this.shared : this.memory;
    return store.increment(key, ttl, limit, blockDuration, throttlerName);
  }
}
