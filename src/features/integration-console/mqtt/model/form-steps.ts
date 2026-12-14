import type { GatewayConnectionForm, GatewayFormErrors, GatewayFormField } from './gateway-form';
import { mqttFormErrors } from './mqtt-validation';

export type ConnectionStepKey = 'broker' | 'topics' | 'advanced' | 'review';

/** The fields each step holds: a step's Next waits for their checks; a refusal sends the form back to the first step with one. */
export const STEP_FIELDS: Readonly<Record<Exclude<ConnectionStepKey, 'review'>, readonly GatewayFormField[]>> = {
  broker: ['displayName', 'brokerUrl', 'username', 'secret'],
  topics: ['topicPrefix'],
  advanced: ['tlsMode', 'caPem', 'caRef', 'servername', 'clientId', 'sessionExpirySeconds', 'keepaliveSeconds', 'connectTimeoutSeconds', 'reconnectMinSeconds', 'reconnectMaxSeconds'],
};

export const STEP_ORDER: readonly ConnectionStepKey[] = ['broker', 'topics', 'advanced', 'review'];

const FIELD_LABELS: Readonly<Record<GatewayFormField, string>> = {
  displayName: 'Name',
  brokerUrl: 'Broker URL',
  protocolVersion: 'Protocol version',
  username: 'User name',
  secret: 'Password',
  topicPrefix: 'Topic prefix',
  tlsMode: 'Trust mode',
  caPem: 'CA certificate',
  caRef: 'CA secret reference',
  servername: 'SNI name override',
  clientId: 'Client id',
  sessionExpirySeconds: 'Session expiry',
  keepaliveSeconds: 'Keep-alive',
  connectTimeoutSeconds: 'Connect timeout',
  reconnectMinSeconds: 'Reconnect backoff min',
  reconnectMaxSeconds: 'Reconnect backoff max',
};

/**
 * Why a step's Next waits: the first of the same client-side rules the save checks (`mqttFormErrors`, unchanged), as
 * "<field>: <rule>"; null once the step's fields pass. The server stays the judge on save.
 */
export function stepBlockedReason(form: GatewayConnectionForm, step: ConnectionStepKey): string | null {
  if (step === 'review') return null;
  const errors = mqttFormErrors(form);
  const field = STEP_FIELDS[step].find((name) => errors[name]);
  return field ? `${FIELD_LABELS[field]}: ${errors[field]}` : null;
}

/** The step of the first field with an error (a server 422), else the review step. */
export function stepOfErrors(errors: GatewayFormErrors): number {
  const index = STEP_ORDER.findIndex((step) => step !== 'review' && STEP_FIELDS[step].some((field) => errors[field]));
  return index >= 0 ? index : STEP_ORDER.length - 1;
}
