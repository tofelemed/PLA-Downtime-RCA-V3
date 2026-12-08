import { describe, expect, it } from 'vitest';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { MQTT_CONNECTION, REMOVED_PROFILE_CONNECTION } from '../mqtt-test-fixtures';
import { emptyGatewayForm, gatewayCreateBody, gatewayEndpointConfig, gatewayFormFromConnection, gatewayUpdateBody, isGatewayConnection } from './gateway-form';

const HDPE_FORM = { ...emptyGatewayForm(), displayName: 'HDPE gateway', brokerUrl: 'mqtts://broker.marun.local:8883', topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MRN-HDPE-', plaUnits: ['Extruder1'] };
const stored = (form = HDPE_FORM): ConnectionView => ({ ...MQTT_CONNECTION, displayName: form.displayName, endpointConfig: gatewayEndpointConfig(form) });

describe('gateway connection form (P3 3.10, contract 1.0)', () => {
  it('builds the gateway endpoint config the server validates', () => {
    expect(gatewayEndpointConfig({ ...emptyGatewayForm(), brokerUrl: 'mqtts://broker.marun.local:8883', topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MRN-HDPE-', plaUnits: ['Extruder1'] })).toEqual({
      mqtt: expect.objectContaining({ topics: ['proact/marun/hdpe/#'], qos: 1, cleanStart: false }),
      payloadProfile: { kind: 'gateway', schemaVersion: '1.0', topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MRN-HDPE-', monitoring: { plaUnits: ['Extruder1'], plaDueMinutes: 30, confirmDueMinutes: 120 } },
    });
  });

  it('starts empty: blank prefixes, no PLA units, due minutes 30 / 120, today\'s transport defaults', () => {
    expect(emptyGatewayForm()).toMatchObject({ topicPrefix: '', eventIdPrefix: '', plaUnits: [], plaDueMinutes: '30', confirmDueMinutes: '120', sessionExpirySeconds: '86400', keepaliveSeconds: '60', protocolVersion: '5', tlsMode: 'system' });
  });

  it('round-trips a stored gateway connection and sends only what changed', () => {
    const connection = stored();
    const form = gatewayFormFromConnection(connection);
    expect(form).toMatchObject({ topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MRN-HDPE-', plaUnits: ['Extruder1'], secret: '' });
    expect(gatewayUpdateBody(form, connection)).toBeNull();
    expect(gatewayUpdateBody({ ...form, secret: 'rotated' }, connection)).toEqual({ secret: 'rotated' });
    expect(gatewayUpdateBody({ ...form, plaDueMinutes: '45' }, connection)?.endpointConfig).toMatchObject({ payloadProfile: { monitoring: { plaDueMinutes: 45 } } });
  });

  it('opens a connection of a removed profile kind with its transport and an empty gateway part', () => {
    expect(isGatewayConnection(MQTT_CONNECTION)).toBe(true);
    expect(isGatewayConnection(REMOVED_PROFILE_CONNECTION)).toBe(false);
    expect(gatewayFormFromConnection(REMOVED_PROFILE_CONNECTION)).toMatchObject({ displayName: 'Lab', brokerUrl: 'mqtt://mqtt:1883', username: 'lab', topicPrefix: '', eventIdPrefix: '', plaUnits: [] });
  });

  it('create body: the password travels once, never inside the endpoint config', () => {
    const body = gatewayCreateBody({ ...HDPE_FORM, secret: 'pw' });
    expect(body).toMatchObject({ sourceType: 'mqtt', displayName: 'HDPE gateway', isActive: true, secret: 'pw' });
    expect(JSON.stringify(body.endpointConfig)).not.toContain('pw');
    expect(gatewayCreateBody(HDPE_FORM)).not.toHaveProperty('secret');
  });
});
