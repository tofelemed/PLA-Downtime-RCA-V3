import { validateGatewayProfile } from '../../src/intake/adapters/mqtt/gateway/gateway-profile';
import { gatewayTypeOfTopic } from '../../src/intake/adapters/mqtt/gateway/gateway-topic';
import { DOWNTIME_STOP } from '../../src/intake/adapters/mqtt/gateway/message-types/downtime-stop';
import {
  closedStop,
  gatewayConnectionBody,
  gatewayEventId,
  gatewayNamespaceOf,
  poisonMessage,
  stampOf,
} from './demo-gateway-plan';

const TENANT = '5f011848-1cb5-4b7c-b75a-8938b46260a9';
const NS = gatewayNamespaceOf(TENANT);
const AT = Date.UTC(2026, 11, 7, 2, 30);
const MINUTE = 60_000;

describe('demo gateway plan', () => {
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
    expect(validateGatewayProfile(body.endpointConfig.payloadProfile)).toEqual(
      [],
    );
  });

  it('mints event ids that match the contract pattern and refuses one that cannot', () => {
    expect(gatewayEventId(NS, 'EXT-2', 'DT', stampOf(AT))).toBe(
      'DEMO-T5F011848-EXT2-DT-20261207T0230Z',
    );
    expect(() => gatewayEventId(NS, 'u', 'DT', 'a-b-c-d-e')).toThrow(
      'does not match contract 1.0',
    );
  });

  it('the closed stop is a flat downtime message the parser reads, on its topic', () => {
    const stop = closedStop(NS, {
      unitCode: 'unit100',
      start: AT + 60 * MINUTE,
      end: AT + 80 * MINUTE,
      reasonCode: 'MECH-01',
      description: 'Demo: die pressure trip',
    });
    expect(gatewayTypeOfTopic(stop.topic, NS.topicPrefix)).toEqual({
      type: 'downtime_stop',
    });
    expect(
      DOWNTIME_STOP.parse(stop.payload as Record<string, unknown>),
    ).toMatchObject({ status: 'CLOSED', reasonCode: 'MECH-01' });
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
    });
  });
});
