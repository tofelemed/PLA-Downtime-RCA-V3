import { IsInt, Min } from 'class-validator';
import { EnvInt } from './env-parsers';

/** MQTT subscriber host and the event-time rules of the MQTT intake (06 contract). */
export class MqttConfig {
  @EnvInt()
  @IsInt()
  @Min(1)
  MQTT_RECONCILE_INTERVAL_MS = 10_000;

  @EnvInt()
  @IsInt()
  @Min(1)
  MQTT_HEARTBEAT_INTERVAL_MS = 20_000;

  /** a timestamp further ahead than this is rejected */
  @EnvInt()
  @IsInt()
  @Min(1)
  MQTT_MAX_FUTURE_SKEW_SECONDS = 300;

  /** a late correction with a higher revision still applies within this age (06 contract §4.6) */
  @EnvInt()
  @IsInt()
  @Min(1)
  MQTT_MAX_PAST_DAYS = 400;

  /**
   * Read by nothing since the `measurement` topic was removed (12 Dec 2026); kept while `.env.example` and the
   * Compose file still name it (T7 removes them together).
   */
  @EnvInt()
  @IsInt()
  @Min(1)
  MQTT_MAX_PUBLISHED_AGE_DAYS = 30;

  /** Read by nothing since the `measurement` topic was removed (12 Dec 2026); T7 removes it with the env files. */
  @EnvInt()
  @IsInt()
  @Min(1)
  MQTT_SAMPLE_STALE_DAYS = 7;

  /**
   * Read by nothing since the feed monitor was removed (12 Dec 2026); kept while `.env.example` and the Compose
   * file still name it (T7 removes the three together).
   */
  @EnvInt()
  @IsInt()
  @Min(1)
  FEED_MONITOR_LOOKBACK_HOURS = 48;

  @EnvInt()
  @IsInt()
  @Min(1)
  MQTT_SESSION_EXPIRY_SECONDS = 86_400;

  @EnvInt()
  @IsInt()
  @Min(1)
  MQTT_KEEPALIVE_SECONDS = 60;
}
