import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { DataSource } from 'typeorm';
import { ThrottlerRecord } from './shared-rate-limit';

interface BucketRow {
  hits: number;
  expires_in: number;
  blocked: boolean;
  blocked_for: number;
}

/**
 * One statement per hit, atomic across processes (the row lock of the upsert serialises concurrent hits).
 * Same rules as @nestjs/throttler's in-memory store with a block duration: a hit opens a window of `ttl`;
 * the hit that passes `limit` blocks the bucket for `blockDuration`; hits while blocked are not counted;
 * the first hit after the window or the block ends starts a new window.
 */
const INCREMENT_SQL = `
INSERT INTO "throttle_buckets" AS b ("key", "hits", "expires_at", "blocked_until")
VALUES ($1, 1, now() + make_interval(secs => $2::numeric / 1000), NULL)
ON CONFLICT ("key") DO UPDATE SET
  "hits" = CASE WHEN b."blocked_until" > now() THEN b."hits"
                WHEN b."expires_at" <= now() OR b."blocked_until" <= now() THEN 1
                ELSE b."hits" + 1 END,
  "expires_at" = CASE WHEN b."blocked_until" > now() THEN b."expires_at"
                      WHEN b."expires_at" <= now() OR b."blocked_until" <= now() THEN EXCLUDED."expires_at"
                      ELSE b."expires_at" END,
  "blocked_until" = CASE WHEN b."blocked_until" > now() THEN b."blocked_until"
                         WHEN b."expires_at" <= now() OR b."blocked_until" <= now() THEN NULL
                         WHEN b."hits" + 1 > $3 THEN now() + make_interval(secs => $4::numeric / 1000)
                         ELSE NULL END
RETURNING "hits",
          ceil(extract(epoch FROM "expires_at" - now()))::int AS "expires_in",
          COALESCE("blocked_until" > now(), false) AS "blocked",
          COALESCE(ceil(extract(epoch FROM "blocked_until" - now()))::int, 0) AS "blocked_for"`;

/** Throttler store shared by every API process: the `throttle_buckets` table. */
export class PostgresThrottlerStorage implements ThrottlerStorage {
  private readonly logger = new Logger(PostgresThrottlerStorage.name);

  constructor(private readonly dataSource: DataSource) {}

  /** A database failure answers 503 (the sign-in route is unavailable), never a 500 or an unthrottled pass. */
  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
  ): Promise<ThrottlerRecord> {
    let row: BucketRow;
    try {
      [row] = await this.dataSource.query<BucketRow[]>(INCREMENT_SQL, [
        key,
        ttl,
        limit,
        blockDuration,
      ]);
    } catch (error: unknown) {
      this.logger.error(
        `Shared rate-limit bucket unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new ServiceUnavailableException(
        'The sign-in service is temporarily unavailable; try again shortly',
      );
    }
    return {
      totalHits: row.hits,
      timeToExpire: row.expires_in,
      isBlocked: row.blocked,
      timeToBlockExpire: row.blocked ? row.blocked_for : 0,
    };
  }

  /** Deletes buckets whose window and block have both ended; returns how many. */
  async purgeExpired(): Promise<number> {
    const result: unknown = await this.dataSource.query(
      `DELETE FROM "throttle_buckets"
        WHERE "expires_at" < now() AND ("blocked_until" IS NULL OR "blocked_until" < now())`,
    );
    return Array.isArray(result) && typeof result[1] === 'number'
      ? result[1]
      : 0;
  }
}
