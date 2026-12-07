import type { ConnectionCreateBody, ConnectionUpdateBody } from '@/api/v2/queries/integration-connections';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { canonicalJson, emptyTransportForm, int, record, text, transportBlock, transportFormOf, type MqttTransportForm } from './mqtt-form';

/**
 * The gateway connection form (P3 3.10, contract 1.0 = `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`): where the
 * gateway publishes (`proact/<site>/<plant>`), the namespace of its event ids, the units that declare PLA and when a
 * missing or unconfirmed declaration is alerted, plus the transport. It produces exactly the backend's gateway
 * `payloadProfile` (`server/.../gateway/gateway-profile.ts`).
 */
export const GATEWAY_SCHEMA_VERSION = '1.0';

export interface GatewayConnectionForm extends MqttTransportForm {
  /** `proact/<site>/<plant>`, e.g. `proact/marun/hdpe` */
  topicPrefix: string;
  /** e.g. `MRN-HDPE-`: every event id of the gateway starts with it */
  eventIdPrefix: string;
  /** unit codes that declare PLA (HDPE-TRAIN: Extruder1) */
  plaUnits: string[];
  plaDueMinutes: string;
  confirmDueMinutes: string;
}

export type GatewayFormField = keyof GatewayConnectionForm;
export type GatewayFormErrors = Partial<Record<GatewayFormField, string>>;

export function emptyGatewayForm(): GatewayConnectionForm {
  return { ...emptyTransportForm(), topicPrefix: '', eventIdPrefix: '', plaUnits: [], plaDueMinutes: '30', confirmDueMinutes: '120' };
}

/** True when the stored connection already reads contract 1.0 (a legacy kind is parked since P3 3.2). */
export function isGatewayConnection(connection: ConnectionView): boolean {
  return record(connection.endpointConfig.payloadProfile).kind === 'gateway';
}

/** The form of a stored connection; a legacy-kind connection keeps its transport and opens the gateway part empty. */
export function gatewayFormFromConnection(connection: ConnectionView): GatewayConnectionForm {
  const base = emptyGatewayForm();
  const transport = transportFormOf(connection);
  if (!isGatewayConnection(connection)) return { ...base, ...transport };
  const profile = record(connection.endpointConfig.payloadProfile);
  const monitoring = record(profile.monitoring);
  const units = Array.isArray(monitoring.plaUnits) ? monitoring.plaUnits.filter((unit): unit is string => typeof unit === 'string') : [];
  return {
    ...base,
    ...transport,
    topicPrefix: text(profile.topicPrefix),
    eventIdPrefix: text(profile.eventIdPrefix),
    plaUnits: units,
    plaDueMinutes: text(monitoring.plaDueMinutes, base.plaDueMinutes),
    confirmDueMinutes: text(monitoring.confirmDueMinutes, base.confirmDueMinutes),
  };
}

/** `endpoint_config` exactly as the gateway adapter validates it: `<topicPrefix>/#` is the one topic filter. */
export function gatewayEndpointConfig(form: GatewayConnectionForm): Record<string, unknown> {
  const topicPrefix = form.topicPrefix.trim();
  return {
    mqtt: transportBlock(form, [`${topicPrefix}/#`]),
    payloadProfile: {
      kind: 'gateway',
      schemaVersion: GATEWAY_SCHEMA_VERSION,
      topicPrefix,
      eventIdPrefix: form.eventIdPrefix.trim(),
      monitoring: { plaUnits: [...form.plaUnits], plaDueMinutes: int(form.plaDueMinutes), confirmDueMinutes: int(form.confirmDueMinutes) },
    },
  };
}

export function gatewayCreateBody(form: GatewayConnectionForm): ConnectionCreateBody {
  return {
    sourceType: 'mqtt',
    displayName: form.displayName.trim(),
    endpointConfig: gatewayEndpointConfig(form),
    isActive: true,
    ...(form.secret ? { secret: form.secret } : {}),
  };
}

/** Only what changed; null when nothing did. A typed secret replaces the stored one. */
export function gatewayUpdateBody(form: GatewayConnectionForm, connection: ConnectionView): ConnectionUpdateBody | null {
  const body: ConnectionUpdateBody = {};
  const config = gatewayEndpointConfig(form);
  if (form.displayName.trim() !== connection.displayName) body.displayName = form.displayName.trim();
  if (canonicalJson(config) !== canonicalJson(connection.endpointConfig)) body.endpointConfig = config;
  if (form.secret) body.secret = form.secret;
  return Object.keys(body).length > 0 ? body : null;
}
