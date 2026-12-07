/**
 * P4 4.11a (A35): the test-weeks seeder writes to a throwaway API and publishes on a throwaway broker only. The dev
 * stack's Compose `mqtt` broker carries HDPE-TRAIN's gateway topics (`proact/marun/hdpe`) into `proact`: with the dev
 * backend running two weeks of messages would land there, and with it stopped its persistent session would queue them
 * for its next start. Only Task 4.11b Step 6 (`--dev-db`, after the owner's second go) may target the dev pair.
 */

/** The dev API port (CLAUDE.md) and the ports the Compose `mqtt` service publishes (docker-compose.yml). */
const DEV_API_PORT = '4004';
const DEV_BROKER_HOST = 'mqtt';
const DEV_BROKER_PORTS: readonly string[] = ['1884', '1885', '8884', '8885'];

export interface SeedTargets {
  apiUrl: string | undefined;
  mqttUrl: string | undefined;
}

function parse(url: string, what: string): URL {
  try {
    return new URL(url);
  } catch {
    throw new Error(`${what} is not a URL`);
  }
}

function devApiReason(apiUrl: string | undefined): string | null {
  if (!apiUrl) return 'PROACT_API_URL is not set';
  const url = parse(apiUrl, 'PROACT_API_URL');
  return url.port === DEV_API_PORT
    ? `PROACT_API_URL names the dev API port ${DEV_API_PORT}`
    : null;
}

function devBrokerReason(mqttUrl: string | undefined): string | null {
  if (!mqttUrl) return 'MARUN_TRAIN_MQTT_URL is not set';
  const url = parse(mqttUrl, 'MARUN_TRAIN_MQTT_URL');
  if (url.hostname === DEV_BROKER_HOST)
    return 'MARUN_TRAIN_MQTT_URL names the Compose broker host "mqtt"';
  if (DEV_BROKER_PORTS.includes(url.port))
    return `MARUN_TRAIN_MQTT_URL names port ${url.port} of the Compose broker`;
  return null;
}

/** Throws unless both targets are throwaway ones; `devDb` (`--dev-db`, 4.11b Step 6 only) lifts the check. */
export function assertThrowawayTargets(env: SeedTargets, devDb: boolean): void {
  if (devDb) return;
  const reason = devApiReason(env.apiUrl) ?? devBrokerReason(env.mqttUrl);
  if (reason)
    throw new Error(
      `refusing to seed the test weeks: ${reason} (use a throwaway API and broker, A35)`,
    );
}
