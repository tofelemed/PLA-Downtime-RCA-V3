import type { FieldError } from '@/api/v2/errors';
import type { GatewayFormErrors, GatewayFormField } from './gateway-form';

/** The fields under the form's Advanced disclosure: it opens when one of them has an error. */
export const ADVANCED_FIELDS: ReadonlySet<GatewayFormField> = new Set<GatewayFormField>([
  'clientId',
  'tlsMode',
  'caPem',
  'caRef',
  'servername',
  'sessionExpirySeconds',
  'keepaliveSeconds',
  'connectTimeoutSeconds',
  'reconnectMinSeconds',
  'reconnectMaxSeconds',
]);

/**
 * Server field paths (`endpointConfig.mqtt.x`, `endpointConfig.payloadProfile.y`, `secret`) → form field. A field the
 * form does not show (protocol version, event id prefix) lands on the nearest one that is shown.
 */
const SERVER_FIELDS: ReadonlyArray<[pattern: RegExp, field: GatewayFormField]> = [
  [/^displayName$/, 'displayName'],
  [/^secret$/, 'secret'],
  [/^endpointConfig\.mqtt\.brokerUrl$/, 'brokerUrl'],
  [/^endpointConfig\.mqtt\.topics(\[\d+\])?$/, 'topicPrefix'],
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

/** Whether any error sits under Advanced. */
export function hasAdvancedErrors(errors: GatewayFormErrors): boolean {
  return (Object.keys(errors) as GatewayFormField[]).some((field) => ADVANCED_FIELDS.has(field));
}
