import type { FieldError } from '@/api/v2/errors';
import type { GatewayFormErrors, GatewayFormField } from './gateway-form';

/** The three wizard steps (P3 3.10): gateway → basics → connection. */
export type WizardStep = 'gateway' | 'basics' | 'connection';
export const WIZARD_STEPS: ReadonlyArray<{ key: WizardStep; label: string }> = [
  { key: 'gateway', label: 'Gateway' },
  { key: 'basics', label: 'Basics' },
  { key: 'connection', label: 'Connection' },
];

/** Which step owns each form field (and so each inline error). */
export const FIELD_STEP: Record<GatewayFormField, WizardStep> = {
  topicPrefix: 'gateway',
  eventIdPrefix: 'gateway',
  plaUnits: 'gateway',
  plaDueMinutes: 'gateway',
  confirmDueMinutes: 'gateway',
  displayName: 'basics',
  brokerUrl: 'basics',
  protocolVersion: 'connection',
  username: 'connection',
  secret: 'connection',
  clientId: 'connection',
  tlsMode: 'connection',
  caPem: 'connection',
  caRef: 'connection',
  servername: 'connection',
  sessionExpirySeconds: 'connection',
  keepaliveSeconds: 'connection',
  connectTimeoutSeconds: 'connection',
  reconnectMinSeconds: 'connection',
  reconnectMaxSeconds: 'connection',
};

/** Server field paths (`endpointConfig.mqtt.x`, `endpointConfig.payloadProfile.y`, `secret`) → form field. */
const SERVER_FIELDS: ReadonlyArray<[pattern: RegExp, field: GatewayFormField]> = [
  [/^displayName$/, 'displayName'],
  [/^secret$/, 'secret'],
  [/^endpointConfig\.mqtt\.brokerUrl$/, 'brokerUrl'],
  [/^endpointConfig\.mqtt\.topics(\[\d+\])?$/, 'topicPrefix'],
  [/^endpointConfig\.mqtt\.protocolVersion$/, 'protocolVersion'],
  [/^endpointConfig\.mqtt\.username$/, 'username'],
  [/^endpointConfig\.mqtt\.clientId$/, 'clientId'],
  [/^endpointConfig\.mqtt\.tls\.caPem$/, 'caPem'],
  [/^endpointConfig\.mqtt\.tls\.caRef$/, 'caRef'],
  [/^endpointConfig\.mqtt\.tls\.servername$/, 'servername'],
  [/^endpointConfig\.mqtt\.tls(\.\w+)?$/, 'tlsMode'],
  [/^endpointConfig\.mqtt\.sessionExpirySeconds$/, 'sessionExpirySeconds'],
  [/^endpointConfig\.mqtt\.keepaliveSeconds$/, 'keepaliveSeconds'],
  [/^endpointConfig\.mqtt\.connectTimeoutSeconds$/, 'connectTimeoutSeconds'],
  [/^endpointConfig\.mqtt\.reconnect(\.\w+)?$/, 'reconnectMinSeconds'],
  [/^endpointConfig\.payloadProfile\.topicPrefix$/, 'topicPrefix'],
  [/^endpointConfig\.payloadProfile\.eventIdPrefix$/, 'eventIdPrefix'],
  [/^endpointConfig\.payloadProfile\.monitoring\.plaUnits(\[\d+\])?$/, 'plaUnits'],
  [/^endpointConfig\.payloadProfile\.monitoring\.plaDueMinutes$/, 'plaDueMinutes'],
  [/^endpointConfig\.payloadProfile\.monitoring\.confirmDueMinutes$/, 'confirmDueMinutes'],
  [/^endpointConfig\.payloadProfile(\..+)?$/, 'topicPrefix'],
  [/^endpointConfig\.mqtt(\..+)?$/, 'brokerUrl'],
];

/** The form field a server field error belongs to (null = not a form field; shown as a refusal). */
export function formFieldOf(serverField: string): GatewayFormField | null {
  const match = SERVER_FIELDS.find(([pattern]) => pattern.test(serverField));
  return match ? match[1] : null;
}

/** Server field errors as inline form errors (first message per field wins). */
export function errorsFromServer(fieldErrors: readonly FieldError[]): GatewayFormErrors {
  const errors: GatewayFormErrors = {};
  for (const entry of fieldErrors) {
    const field = formFieldOf(entry.field);
    if (field && !errors[field]) errors[field] = entry.message;
  }
  return errors;
}

/** The first step (in wizard order) that has an error, or null. */
export function firstStepWithErrors(errors: GatewayFormErrors): WizardStep | null {
  const fields = Object.keys(errors) as GatewayFormField[];
  return WIZARD_STEPS.map((step) => step.key).find((step) => fields.some((field) => FIELD_STEP[field] === step)) ?? null;
}

/** The errors that belong to one step. */
export function errorsOfStep(errors: GatewayFormErrors, step: WizardStep): GatewayFormErrors {
  return Object.fromEntries(Object.entries(errors).filter(([field]) => FIELD_STEP[field as GatewayFormField] === step)) as GatewayFormErrors;
}
