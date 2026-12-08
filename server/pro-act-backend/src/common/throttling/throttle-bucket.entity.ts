import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * Hit counter of one shared rate-limit bucket (`@SharedRateLimit()` routes), read and written by every API
 * process (`PostgresThrottlerStorage`). A fixed window: `hits` within the window ending at `expires_at`;
 * over the limit the bucket is blocked until `blocked_until`. Expired rows are purged by
 * `ThrottleBucketCleanupJob` in the worker.
 */
@Entity('throttle_buckets')
export class ThrottleBucket {
  /** `shared:` + the throttler's sha256 key (route, throttler name, user or IP tracker) */
  @PrimaryColumn({ name: 'key', type: 'varchar', length: 128 })
  key: string;

  @Column({ name: 'hits', type: 'int' })
  hits: number;

  @Index('IDX_throttle_buckets_expires_at')
  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'blocked_until', type: 'timestamptz', nullable: true })
  blockedUntil: Date | null;
}
