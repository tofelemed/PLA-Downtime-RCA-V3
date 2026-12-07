import { EntityManager } from 'typeorm';
import { plantTimeZoneOf } from '../gateway/gateway-profile';
import { MqttConnectionConfig } from '../mqtt-config';

/** What a running session was started with: the configuration version and the plant time zone it decodes in. */
export interface RunningBinding {
  configVersion: number;
  config: MqttConnectionConfig;
  plantTimeZone: string | null;
}

/**
 * Why a running session must restart, or null: a new configuration version, or — for a gateway profile, the only
 * kind that dates messages in the plant zone — a plant time zone other than the one the session started with (the
 * zone is read when a session starts, so a change reaches a running session only through a restart; the restart
 * then waits for a zone if the plant lost it). Read on every reconcile sweep: one indexed row per gateway session.
 */
export async function restartReasonOf(
  manager: EntityManager,
  tenantId: string,
  running: RunningBinding,
  configVersion: number,
): Promise<string | null> {
  if (running.configVersion !== configVersion) {
    return `Configuration version ${running.configVersion} → ${configVersion}`;
  }
  if (running.config.payloadProfile.kind !== 'gateway') return null;
  const zone = await plantTimeZoneOf(manager, tenantId);
  if (zone === running.plantTimeZone) return null;
  return `Plant time zone ${running.plantTimeZone ?? 'none'} → ${zone ?? 'none'}`;
}
