import { describe, expect, it } from 'vitest';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { MQTT_CONNECTION, REMOVED_PROFILE_CONNECTION } from '../mqtt-test-fixtures';
import { emptyGatewayForm, gatewayCreateBody, gatewayEndpointConfig, gatewayFormFromConnection, gatewayUpdateBody, isGatewayConnection } from './gateway-form';

const HDPE_FORM = { ...emptyGatewayForm(), displayName: 'HDPE gateway', brokerUrl: 'mqtts://broker.marun.local:8883', topicPrefix: 'proact/marun/hdpe' };
const stored = (form = HDPE_FORM): ConnectionView => ({ ...MQTT_CONNECTION, displayName: form.displayName, endpointConfig: gatewayEndpointConfig(form) });

describe('MQTT connection form (owner decision 12 Dec 2026)', () => {
  it('subscribes <prefix>/pla and <prefix>/downtime and sends only the kind and topic prefix', () => {
    expect(gatewayEndpointConfig(HDPE_FORM)).toEqual({
      mqtt: expect.objectContaining({ topics: ['proact/marun/hdpe/pla', 'proact/marun/hdpe/downtime'], qos: 1, cleanStart: false }),
      payloadProfile: { kind: 'gateway', topicPrefix: 'proact/marun/hdpe' },
    });
  });

  it("starts empty with today's transport defaults", () => {
    expect(emptyGatewayForm()).toMatchObject({ topicPrefix: '', sessionExpirySeconds: '86400', keepaliveSeconds: '60', protocolVersion: '5', tlsMode: 'system' });
  });

  it('round-trips a stored connection and sends only what changed', () => {
    const connection = stored();
    const form = gatewayFormFromConnection(connection);
    expect(form).toMatchObject({ topicPrefix: 'proact/marun/hdpe', secret: '' });
    expect(gatewayUpdateBody(form, connection)).toBeNull();
    expect(gatewayUpdateBody({ ...form, secret: 'rotated' }, connection)).toEqual({ secret: 'rotated' });
  });

  it('re-saving a connection stored with the old # filter and legacy profile keys drops them', () => {
    const body = gatewayUpdateBody(gatewayFormFromConnection(MQTT_CONNECTION), MQTT_CONNECTION);
    expect(body?.endpointConfig).toMatchObject({ mqtt: { topics: ['proact/marun/hdpe/pla', 'proact/marun/hdpe/downtime'] } });
    expect(body?.endpointConfig?.payloadProfile).toEqual({ kind: 'gateway', topicPrefix: 'proact/marun/hdpe' });
  });

  it('opens a connection of a removed profile kind with its transport and an empty topic prefix', () => {
    expect(isGatewayConnection(MQTT_CONNECTION)).toBe(true);
    expect(isGatewayConnection(REMOVED_PROFILE_CONNECTION)).toBe(false);
    expect(gatewayFormFromConnection(REMOVED_PROFILE_CONNECTION)).toMatchObject({ displayName: 'Lab', brokerUrl: 'mqtt://mqtt:1883', username: 'lab', topicPrefix: '' });
  });

  it('create body: the password travels once, never inside the endpoint config', () => {
    const body = gatewayCreateBody({ ...HDPE_FORM, secret: 'pw' });
    expect(body).toMatchObject({ sourceType: 'mqtt', displayName: 'HDPE gateway', isActive: true, secret: 'pw' });
    expect(JSON.stringify(body.endpointConfig)).not.toContain('pw');
    expect(gatewayCreateBody(HDPE_FORM)).not.toHaveProperty('secret');
  });
});
