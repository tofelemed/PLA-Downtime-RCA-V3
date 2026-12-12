import { IsInt, Min } from 'class-validator';
import { EnvInt } from './env-parsers';

/** MQTT subscriber host and the event-time rule of the MQTT intake (`docs/MQTT_PAYLOADS_FOR_OT.md`). */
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

  @EnvInt()
  @IsInt()
  @Min(1)
  MQTT_SESSION_EXPIRY_SECONDS = 86_400;

  @EnvInt()
  @IsInt()
  @Min(1)
  MQTT_KEEPALIVE_SECONDS = 60;
}
