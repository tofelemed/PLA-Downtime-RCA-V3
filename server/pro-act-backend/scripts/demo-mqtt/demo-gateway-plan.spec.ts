import { validateGatewayPayload } from '../../src/intake/adapters/mqtt/gateway/contract/gateway-validator';
import { validateGatewayProfile } from '../../src/intake/adapters/mqtt/gateway/gateway-profile';
import { gatewayTypeOfTopic } from '../../src/intake/adapters/mqtt/gateway/gateway-topic';
import {
  closedStop,
  gatewayConnectionBody,
  gatewayEventId,
  gatewayHeartbeat,
  gatewayNamespaceOf,
  GatewaySample,
  measurementBatch,
  measurementBatches,
  poisonMessage,
  stampOf,
} from './demo-gateway-plan';

const TENANT = '5f011848-1cb5-4b7c-b75a-8938b46260a9';
const NS = gatewayNamespaceOf(TENANT);
const AT = Date.UTC(2026, 11, 7, 2, 30);
const MINUTE = 60_000;

const samples = (count: number): GatewaySample[] =>
  Array.from({ length: count }, (_, minute) => ({
    point: 'DEMO-HDPE-unit200-pellet-rate',
    value: 28,
    uom: 't/h',
    at: AT + minute * MINUTE,
  }));

describe('demo gateway plan (contract 1.0)', () => {
  it('derives one namespace per tenant that the gateway profile accepts', () => {
    expect(NS).toEqual({
      topicPrefix: 'proact/demo/t5f011848',
      eventIdPrefix: 'DEMO-T5F011848-',
    });
    expect(
      gatewayNamespaceOf('1c19bda6-1c5e-42ac-af59-e1bda46b804f').topicPrefix,
    ).not.toBe(NS.topicPrefix);
    expect(() => gatewayNamespaceOf('demo-plant')).toThrow('expected a UUID');
  });

  it('builds the connection body the gateway wizard produces, valid for the backend profile rules', () => {
    const body = gatewayConnectionBody('mqtt://mqtt:1883', NS);
    const mqtt = body.endpointConfig.mqtt as {
      topics: string[];
      qos: number;
      cleanStart: boolean;
      maxMessageBytes: number;
      brokerUrl: string;
    };
    expect(mqtt).toMatchObject({
      brokerUrl: 'mqtt://mqtt:1883',
      topics: ['proact/demo/t5f011848/#'],
      qos: 1,
      cleanStart: false,
      maxMessageBytes: 65_536,
    });
    expect(mqtt).not.toHaveProperty('availabilityTopic');
    expect(
      validateGatewayProfile(body.endpointConfig.payloadProfile, mqtt.topics),
    ).toEqual([]);
  });

  it('mints event ids that match the contract pattern and refuses one that cannot', () => {
    expect(gatewayEventId(NS, 'unit200', 'MEAS', '20261207T0230Z-126')).toBe(
      'DEMO-T5F011848-UNIT200-MEAS-20261207T0230Z-126',
    );
    expect(gatewayEventId(NS, 'EXT-2', 'DT', stampOf(AT))).toBe(
      'DEMO-T5F011848-EXT2-DT-20261207T0230Z',
    );
    expect(() => gatewayEventId(NS, 'u', 'DT', 'a-b-c-d-e')).toThrow(
      'does not match contract 1.0',
    );
  });

  it('measurement batches conform to the schema, sit on the unit topic and stay under the transport limit', () => {
    const batches = measurementBatches(NS, 'unit200', samples(450), AT);
    expect(batches).toHaveLength(3);
    for (const batch of batches) {
      expect(gatewayTypeOfTopic(batch.topic, NS.topicPrefix)).toEqual({
        type: 'measurement',
        unitCode: 'unit200',
      });
      expect(validateGatewayPayload('measurement', batch.payload)).toEqual([]);
      expect(Buffer.byteLength(JSON.stringify(batch.payload))).toBeLessThan(
        65_536,
      );
    }
    const first = batches[0].payload as {
      samples: Array<{ timestamp: string }>;
      event_id: string;
    };
    expect(first.samples[0].timestamp).toBe('2026-12-07T02:30:00.000Z');
    expect(first.event_id).toBe(
      'DEMO-T5F011848-UNIT200-MEAS-20261207T0230Z-200',
    );
    expect(() => measurementBatch(NS, 'unit200', [], AT)).toThrow(
      '1–500 samples',
    );
  });

  it('the heartbeat and the closed stop conform to their schemas and topics', () => {
    const heartbeat = gatewayHeartbeat(NS, 'boot-2026-12-07', AT);
    expect(gatewayTypeOfTopic(heartbeat.topic, NS.topicPrefix)).toEqual({
      type: 'gateway_status',
      unitCode: null,
    });
    expect(validateGatewayPayload('gateway_status', heartbeat.payload)).toEqual(
      [],
    );
    const stop = closedStop(
      NS,
      {
        unitCode: 'unit100',
        productionDate: '2026-12-07',
        start: AT + 60 * MINUTE,
        end: AT + 80 * MINUTE,
        reasonCode: 'MECH-01',
        description: 'Demo: die pressure trip',
      },
      AT + 81 * MINUTE,
    );
    expect(gatewayTypeOfTopic(stop.topic, NS.topicPrefix)).toEqual({
      type: 'downtime_stop',
      unitCode: null,
    });
    expect(validateGatewayPayload('downtime_stop', stop.payload)).toEqual([]);
    expect(stop.payload).toMatchObject({
      status: 'CLOSED',
      event_revision: 2,
      start_time: '2026-12-07T03:30:00.000Z',
      end_time: '2026-12-07T03:50:00.000Z',
    });
  });

  it('the poison message is not JSON, on a topic of the connection', () => {
    const poison = poisonMessage(NS);
    expect(typeof poison.payload).toBe('string');
    expect(() => {
      JSON.parse(poison.payload as string);
    }).toThrow();
    expect(gatewayTypeOfTopic(poison.topic, NS.topicPrefix)).toEqual({
      type: 'downtime_stop',
      unitCode: null,
    });
  });
});
