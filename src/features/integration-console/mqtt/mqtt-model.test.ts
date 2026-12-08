import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { IngestionJobView } from '@/api/v2/types/integrations';
import { emptyGatewayForm, gatewayEndpointConfig } from './model/gateway-form';
import { awaitsSubscribeJob, mqttHealthOf, PARKED_LABELS, secondsSince, subscribeJobOf, subscriptionStatus } from './model/mqtt-health';
import { errorsFromServer, firstStepWithErrors, formFieldOf } from './model/mqtt-steps';
import { brokerUrlProblem, mqttFormErrors, pemProblem, plaUnitsProblem, tlsProblems } from './model/mqtt-validation';
import { topicFiltersOverlap, validateTopicFilter } from './model/topic-rules';

const PEM = '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----';
const NOW = Date.parse('2026-10-11T08:00:00Z');
/** a gateway form the server would accept */
const validForm = () => ({ ...emptyGatewayForm(), displayName: 'HDPE gateway', brokerUrl: 'mqtt://b', topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MRN-HDPE-' });

const job = (patch: Partial<IngestionJobView> = {}): IngestionJobView => ({
  id: 'j1', connectionId: 'c1', scope: { mode: 'subscribe' }, state: 'running', leaseOwner: 'w1', leaseExpiry: '2026-10-11T08:01:00Z', heartbeatAt: '2026-10-11T07:59:50Z',
  committedCursor: null, lastObservationAt: null, lastSuccessAt: null, retryCount: 0, lastError: null, cadence: null, nextRunAt: null, health: {}, rowVersion: 1, createdAt: '2026-10-11T07:00:00Z', updatedAt: null, ...patch,
});

describe('MQTT transport of the gateway form (plan 1.8 step 5, P3 3.10)', () => {
  it('TLS block only carries the keys of its mode; servername only off system', () => {
    const base = { ...validForm(), brokerUrl: 'mqtts://b:8883', caPem: PEM, caRef: 'secrets:x', servername: 'mosquitto' };
    const tls = (form: typeof base) => (gatewayEndpointConfig(form).mqtt as { tls: unknown }).tls;
    expect(tls({ ...base, tlsMode: 'system' })).toEqual({ mode: 'system' });
    expect(tls({ ...base, tlsMode: 'caPem' })).toEqual({ mode: 'caPem', caPem: PEM, servername: 'mosquitto' });
    expect(tls({ ...base, tlsMode: 'caRef' })).toEqual({ mode: 'caRef', caRef: 'secrets:x', servername: 'mosquitto' });
    expect(tls({ ...base, tlsMode: 'insecure' })).toEqual({ mode: 'insecure', servername: 'mosquitto' });
  });

  it('never sends an availability topic (gateway_status carries availability, P3 3.8a)', () => {
    expect(gatewayEndpointConfig(validForm()).mqtt).not.toHaveProperty('availabilityTopic');
  });
});

describe('validation mirrors of mqtt-config.ts / gateway-profile.ts', () => {
  it('broker URL: scheme, host, port, no path; IPv6 in brackets', () => {
    expect(brokerUrlProblem('mqtt://broker.plant.local')).toBeNull();
    expect(brokerUrlProblem('mqtts://192.168.1.9:8883')).toBeNull();
    expect(brokerUrlProblem('mqtt://[::1]:1883')).toBeNull();
    expect(brokerUrlProblem('http://broker')).not.toBeNull();
    expect(brokerUrlProblem('mqtt://broker/path')).not.toBeNull();
    expect(brokerUrlProblem('mqtt://broker:70000')).not.toBeNull();
  });

  it('topic filters: + whole level, # last level only', () => {
    expect(validateTopicFilter('a/+/b/#')).toBeNull();
    expect(validateTopicFilter('a/#/b')).toBe('# is only allowed as the last level');
    expect(validateTopicFilter('a/b#')).toBe('# must be a whole level');
    expect(validateTopicFilter('a/b+/c')).toBe('+ must be a whole level');
    expect(topicFiltersOverlap('proact/v1/+/+/+/+/events', 'proact/v1/HDPE/#')).toBe(true);
    expect(topicFiltersOverlap('a/+/c', 'a/b/d')).toBe(false);
  });

  it('TLS: one mode, mqtts:// required off system, PEM checks', () => {
    expect(tlsProblems({ brokerUrl: 'mqtt://b', tlsMode: 'caPem', caPem: PEM, caRef: '', servername: '' })).toMatchObject({ tlsMode: 'caPem requires an mqtts:// broker URL' });
    expect(pemProblem('')).toMatch(/Paste/);
    expect(pemProblem('nothing')).toBe('Must contain a BEGIN CERTIFICATE block');
    expect(pemProblem(`${PEM}\n-----BEGIN PRIVATE KEY-----`)).toBe('Must not contain a private key');
    expect(pemProblem('x'.repeat(70_000))).toMatch(/At most 65536/);
    expect(tlsProblems({ brokerUrl: 'mqtts://b', tlsMode: 'caRef', caPem: '', caRef: 'nope', servername: 'bad name' })).toEqual({ caRef: 'Must be a secrets:<id> reference', servername: 'Must be a host name' });
    expect(tlsProblems({ brokerUrl: 'mqtts://b', tlsMode: 'insecure', caPem: '', caRef: '', servername: '' })).toEqual({});
  });

  it('whole form: required name, client id pattern, integer ranges, reconnect order', () => {
    expect(mqttFormErrors(validForm())).toEqual({});
    const errors = mqttFormErrors({ ...validForm(), displayName: ' ', clientId: 'pro act', keepaliveSeconds: '0', reconnectMinSeconds: '30', reconnectMaxSeconds: '5', plaDueMinutes: '0' });
    expect(Object.keys(errors).sort()).toEqual(['clientId', 'displayName', 'keepaliveSeconds', 'plaDueMinutes', 'reconnectMaxSeconds']);
    expect(errors.reconnectMaxSeconds).toBe('Must be at least the minimum');
  });

  it('session expiry is at least a day for a gateway, as the server refuses below 86400 (P3 3.8a)', () => {
    expect(mqttFormErrors({ ...validForm(), sessionExpirySeconds: '3600' }).sessionExpirySeconds).toMatch(/between 86400 and/);
    expect(mqttFormErrors({ ...validForm(), sessionExpirySeconds: '86400' }).sessionExpirySeconds).toBeUndefined();
  });

  it('gateway identity: proact/<site>/<plant> prefix, event-id prefix groups ending in -, PLA unit codes', () => {
    const errors = mqttFormErrors({ ...validForm(), topicPrefix: 'proact/Marun', eventIdPrefix: 'mrn-hdpe' });
    expect(Object.keys(errors).sort()).toEqual(['eventIdPrefix', 'topicPrefix']);
    expect(plaUnitsProblem(['Extruder1'])).toBeNull();
    expect(plaUnitsProblem(['Extruder1', 'Extruder1'])).toBe('"Extruder1" is listed twice');
    expect(plaUnitsProblem(['bad code'])).toBe('"bad code" is not a unit code');
  });
});

describe('server field errors → form field → wizard step', () => {
  it('maps every documented path onto the owning step', () => {
    expect(formFieldOf('endpointConfig.mqtt.brokerUrl')).toBe('brokerUrl');
    expect(formFieldOf('endpointConfig.mqtt.topics[0]')).toBe('topicPrefix');
    expect(formFieldOf('endpointConfig.mqtt.tls.caPem')).toBe('caPem');
    expect(formFieldOf('endpointConfig.mqtt.tls.mode')).toBe('tlsMode');
    expect(formFieldOf('endpointConfig.mqtt.reconnect')).toBe('reconnectMinSeconds');
    expect(formFieldOf('endpointConfig.mqtt.sessionExpirySeconds')).toBe('sessionExpirySeconds');
    expect(formFieldOf('endpointConfig.payloadProfile.eventIdPrefix')).toBe('eventIdPrefix');
    expect(formFieldOf('endpointConfig.payloadProfile.monitoring.plaUnits[1]')).toBe('plaUnits');
    expect(formFieldOf('endpointConfig.payloadProfile.monitoring.confirmDueMinutes')).toBe('confirmDueMinutes');
    expect(formFieldOf('endpointConfig.payloadProfile.other')).toBe('topicPrefix');
    expect(formFieldOf('secret')).toBe('secret');
    expect(formFieldOf('somethingElse')).toBeNull();
    const errors = errorsFromServer([
      { field: 'endpointConfig.mqtt.keepaliveSeconds', message: 'too big' },
      { field: 'endpointConfig.mqtt.brokerUrl', message: 'bad' },
      { field: 'endpointConfig.mqtt.brokerUrl', message: 'ignored second' },
    ]);
    expect(errors).toEqual({ keepaliveSeconds: 'too big', brokerUrl: 'bad' });
    expect(firstStepWithErrors(errors)).toBe('basics');
    expect(firstStepWithErrors({ topicPrefix: 'x', secret: 'y' })).toBe('gateway');
    expect(firstStepWithErrors({ secret: 'required when the endpoint changes' })).toBe('connection');
    expect(firstStepWithErrors({})).toBeNull();
  });
});

describe('subscription health and status (design §8)', () => {
  it('parses the heartbeat keys and tolerates missing ones', () => {
    const health = mqttHealthOf({ connected: true, reconnects: 2, counters: { received: 5, accepted: 4, quarantined: 1 }, subscribedTopics: ['a/#', 7], persistFailed: null, sourceAvailable: false, effectiveClientId: 'proact-x' });
    expect(health).toMatchObject({ connected: true, reconnects: 2, subscribedTopics: ['a/#'], sourceAvailable: false, effectiveClientId: 'proact-x', counters: { received: 5, accepted: 4, quarantined: 1, duplicate: 0, parked: 0 } });
    expect(mqttHealthOf(undefined).connected).toBe(false);
  });

  it('waits for the worker until the subscribe job exists and has left "created"', () => {
    expect(awaitsSubscribeJob([])).toBe(true);
    expect(awaitsSubscribeJob([job({ scope: { mode: 'window' } })])).toBe(true);
    expect(awaitsSubscribeJob([job({ state: 'created' })])).toBe(true);
    expect(awaitsSubscribeJob([job()])).toBe(false);
    expect(awaitsSubscribeJob([job({ state: 'paused' })])).toBe(false);
  });

  it('picks the live subscribe job and never says healthy when persisting fails', () => {
    expect(subscribeJobOf([job({ id: 'old', state: 'stopped' }), job({ id: 'live' }), job({ id: 'pull', scope: { mode: 'window' } })])?.id).toBe('live');
    expect(subscribeJobOf([])).toBeNull();
    const connected = mqttHealthOf({ connected: true });
    expect(subscriptionStatus(job(), connected, NOW).status).toBe('connected');
    expect(subscriptionStatus(job(), mqttHealthOf({ connected: true, persistFailed: { at: 'x', error: 'db down' } }), NOW)).toMatchObject({ status: 'persist_failed', tone: 'error', detail: 'db down' });
    expect(subscriptionStatus(job(), mqttHealthOf({ connected: true, parkedReason: 'duplicate_feed', parkedDetail: 'other wins' }), NOW)).toMatchObject({ status: 'parked', tone: 'warning', label: 'Parked: duplicate feed' });
    const removed = 'Payload profile feeds is no longer supported; re-save the connection as a gateway connection';
    expect(subscriptionStatus(job(), mqttHealthOf({ connected: false, parkedReason: 'profile_kind_removed', parkedDetail: removed }), NOW)).toMatchObject({ status: 'parked', tone: 'warning', label: 'Parked: message profile no longer supported', detail: removed });
    expect(subscriptionStatus(job(), mqttHealthOf({ connected: false, parkedReason: 'some_later_reason' }), NOW)).toMatchObject({ status: 'parked', label: 'Parked' });
    expect(subscriptionStatus(job(), mqttHealthOf({ connected: false, connectionError: 'ECONNREFUSED' }), NOW)).toMatchObject({ status: 'disconnected', detail: 'ECONNREFUSED' });
    expect(subscriptionStatus(job({ leaseExpiry: '2026-10-11T07:00:00Z' }), connected, NOW).status).toBe('no_lease');
    expect(subscriptionStatus(job({ state: 'paused' }), connected, NOW)).toMatchObject({ status: 'paused', tone: 'idle' });
    expect(subscriptionStatus(null, connected, NOW).status).toBe('no_job');
  });
});

describe('park labels (P3 3.2)', () => {
  it('match the Connectivity list labels of the backend feed status word for word', () => {
    const text = readFileSync(join(process.cwd(), 'server', 'pro-act-backend', 'src', 'intake', 'adapters', 'mqtt', 'host', 'feed-status.ts'), 'utf8');
    const block = /const PARKED_LABELS[^=]*=\s*\{([\s\S]*?)\};/.exec(text)?.[1] ?? '';
    const server = Object.fromEntries([...block.matchAll(/(\w+):\s*'([^']+)'/g)].map((match) => [match[1], match[2]]));
    expect(Object.keys(server).length).toBeGreaterThan(0);
    expect(PARKED_LABELS).toEqual(server);
  });
});

describe('secondsSince', () => {
  const now = Date.parse('2026-10-11T08:00:00Z');
  it('is signed: positive in the past, negative when the source clock is ahead, null for never', () => {
    expect(secondsSince('2026-10-11T07:59:50Z', now)).toBe(10);
    expect(secondsSince('2026-10-11T08:00:42Z', now)).toBe(-42);
    expect(secondsSince(null, now)).toBeNull();
  });
});
