import type { GatewayConnectionForm, GatewayFormErrors } from './gateway-form';
import { MIN_SESSION_EXPIRY_SECONDS, type MqttTransportForm } from './mqtt-form';

/**
 * Client-side mirror of the adapter's validation (`mqtt-config.ts`, `gateway-profile.ts`, `gateway-transport.ts`)
 * for instant feedback. The server stays the judge: its 422 field errors are mapped onto the same fields
 * (`mqtt-steps.ts`).
 */
const LABEL = '[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?';
const BROKER_URL = new RegExp(`^(mqtts?)://(?:\\[[0-9A-Fa-f:.]+\\]|${LABEL}(?:\\.${LABEL})*)(?::(\\d{1,5}))?$`);
export const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const SERVERNAME_PATTERN = /^[A-Za-z0-9.-]{1,253}$/;
const CA_REF_PATTERN = /^secrets:[0-9a-f-]{36}$/;
const MAX_PEM_LENGTH = 65_536;
/** mirrors of `gateway-profile.ts` */
export const TOPIC_PREFIX_PATTERN = /^proact\/[a-z0-9_-]+\/[a-z0-9_-]+$/;
export const EVENT_ID_PREFIX_PATTERN = /^[A-Z0-9]+(-[A-Z0-9]+)*-$/;
const UNIT_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const MAX_PLA_UNITS = 20;

export function isSecureBrokerUrl(brokerUrl: string): boolean {
  return /^mqtts:\/\//i.test(brokerUrl.trim());
}

/** The problem with a broker URL, or null (mirror of `parseBrokerUrl`). */
export function brokerUrlProblem(value: string): string | null {
  const match = BROKER_URL.exec(value.trim());
  if (!match) return 'Enter mqtt://host[:port] or mqtts://host[:port] (IPv6 in brackets; no path)';
  const port = match[2] === undefined ? 1883 : Number(match[2]);
  return port >= 1 && port <= 65535 ? null : 'Port must be between 1 and 65535';
}

function intProblem(value: string, min: number, max: number): string | null {
  const trimmed = value.trim();
  const message = `Must be an integer between ${min} and ${max}`;
  if (!/^-?\d+$/.test(trimmed)) return message;
  const number = Number(trimmed);
  return number >= min && number <= max ? null : message;
}

export function pemProblem(pem: string): string | null {
  if (pem.length === 0) return 'Paste the CA certificate (PEM) for mode caPem';
  if (pem.length > MAX_PEM_LENGTH) return `At most ${MAX_PEM_LENGTH} characters`;
  if (!pem.includes('BEGIN CERTIFICATE')) return 'Must contain a BEGIN CERTIFICATE block';
  if (pem.includes('PRIVATE KEY')) return 'Must not contain a private key';
  return null;
}

/** Exactly one trust mode; anything but `system` needs mqtts://; the PEM and reference checks. */
export function tlsProblems(form: Pick<MqttTransportForm, 'brokerUrl' | 'tlsMode' | 'caPem' | 'caRef' | 'servername'>): GatewayFormErrors {
  const errors: GatewayFormErrors = {};
  if (form.tlsMode !== 'system' && !isSecureBrokerUrl(form.brokerUrl)) errors.tlsMode = `${form.tlsMode} requires an mqtts:// broker URL`;
  if (form.tlsMode === 'caPem') {
    const problem = pemProblem(form.caPem);
    if (problem) errors.caPem = problem;
  }
  if (form.tlsMode === 'caRef' && !CA_REF_PATTERN.test(form.caRef.trim())) errors.caRef = 'Must be a secrets:<id> reference';
  if (form.servername.trim() && !SERVERNAME_PATTERN.test(form.servername.trim())) errors.servername = 'Must be a host name';
  return errors;
}

type IntField = 'sessionExpirySeconds' | 'keepaliveSeconds' | 'connectTimeoutSeconds' | 'reconnectMinSeconds' | 'reconnectMaxSeconds' | 'plaDueMinutes' | 'confirmDueMinutes';

/** Session expiry from a day up (P3 3.8a: the gateway outage budget); due minutes as `gateway-profile.ts` limits them. */
const INT_RANGES: ReadonlyArray<[IntField, number, number]> = [
  ['sessionExpirySeconds', MIN_SESSION_EXPIRY_SECONDS, 4_294_967_295],
  ['keepaliveSeconds', 1, 65_535],
  ['connectTimeoutSeconds', 1, 300],
  ['reconnectMinSeconds', 1, 3600],
  ['reconnectMaxSeconds', 1, 3600],
  ['plaDueMinutes', 1, 1440],
  ['confirmDueMinutes', 1, 10_080],
];

function rangeProblems(form: GatewayConnectionForm): GatewayFormErrors {
  const errors: GatewayFormErrors = {};
  for (const [field, min, max] of INT_RANGES) {
    const problem = intProblem(form[field], min, max);
    if (problem) errors[field] = problem;
  }
  if (!errors.reconnectMinSeconds && !errors.reconnectMaxSeconds && Number(form.reconnectMaxSeconds) < Number(form.reconnectMinSeconds)) {
    errors.reconnectMaxSeconds = 'Must be at least the minimum';
  }
  return errors;
}

/** The problem with the PLA unit list, or null (codes, unique, at most 20). */
export function plaUnitsProblem(units: readonly string[]): string | null {
  if (units.length > MAX_PLA_UNITS) return `At most ${MAX_PLA_UNITS} units`;
  const bad = units.find((unit) => !UNIT_CODE_PATTERN.test(unit));
  if (bad !== undefined) return `"${bad}" is not a unit code`;
  const duplicate = units.find((unit, index) => units.indexOf(unit) !== index);
  return duplicate === undefined ? null : `"${duplicate}" is listed twice`;
}

function gatewayProblems(form: GatewayConnectionForm): GatewayFormErrors {
  const errors: GatewayFormErrors = {};
  if (!TOPIC_PREFIX_PATTERN.test(form.topicPrefix.trim())) errors.topicPrefix = 'Must be proact/<site>/<plant> (lower case letters, digits, - and _)';
  if (!EVENT_ID_PREFIX_PATTERN.test(form.eventIdPrefix.trim())) errors.eventIdPrefix = 'Upper-case letters and digits in groups ending with -, e.g. MRN-HDPE-';
  const units = plaUnitsProblem(form.plaUnits);
  if (units) errors.plaUnits = units;
  return errors;
}

/** Every rule the server applies, as inline messages per form field (empty = nothing to fix). */
export function mqttFormErrors(form: GatewayConnectionForm): GatewayFormErrors {
  const errors: GatewayFormErrors = { ...gatewayProblems(form), ...tlsProblems(form), ...rangeProblems(form) };
  if (form.displayName.trim() === '') errors.displayName = 'Name is required';
  const url = brokerUrlProblem(form.brokerUrl);
  if (url) errors.brokerUrl = url;
  if (form.clientId.trim() && !CLIENT_ID_PATTERN.test(form.clientId.trim())) errors.clientId = 'Must match ^[A-Za-z0-9_-]{1,64}$ (blank = derived proact-<connection id>)';
  if (form.username.length > 256) errors.username = 'At most 256 characters';
  return errors;
}
