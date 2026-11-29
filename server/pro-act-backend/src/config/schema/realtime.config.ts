import { IsBoolean, IsInt, Min } from 'class-validator';
import { EnvBoolean, EnvInt } from './env-parsers';

/** Socket.IO feed of outbox rows to the browser. */
export class RealtimeConfig {
  @EnvBoolean()
  @IsBoolean()
  REALTIME_FEED_ENABLED = true;

  @EnvInt()
  @IsInt()
  @Min(1)
  REALTIME_POLL_MS = 1000;

  @EnvInt()
  @IsInt()
  @Min(1)
  REALTIME_BATCH_SIZE = 500;

  @EnvInt()
  @IsInt()
  @Min(1)
  REALTIME_QUERY_TIMEOUT_MS = 5000;

  @EnvInt()
  @IsInt()
  @Min(1)
  REALTIME_GAP_GRACE_MS = 10_000;

  /** messages kept for a reconnecting client */
  @EnvInt()
  @IsInt()
  @Min(1)
  REALTIME_REPLAY_SIZE = 500;
}
