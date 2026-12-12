import { EntityManager } from 'typeorm';
import { HDPE_GATEWAY_PROFILE } from '../../../../../test/fixtures/mqtt/gateway';
import { parseMqttConfig, validateMqttConfig } from '../mqtt-config';
import {
  gatewayProfileOf,
  PLANT_ZONE_MISSING,
  plantTimeZoneOf,
  plantZoneProblem,
  validateGatewayProfile,
} from './gateway-profile';
import { gatewayTransportDefaults } from './gateway-transport';

const BROKER = 'mqtts://broker.test:8883';
const profile = (change: Record<string, unknown> = {}) => ({
  ...HDPE_GATEWAY_PROFILE,
  ...change,
});

/** A manager whose `query` answers the tenants lookup with `timezone`. */
function managerWith(timezone: string | null | undefined): EntityManager {
  const rows = timezone === undefined ? [] : [{ timezone }];
  return {
    query: jest.fn().mockResolvedValue(rows),
  } as unknown as EntityManager;
}

describe('gateway payload profile (P3 3.3a, P3-5)', () => {
  it('accepts the HDPE-TRAIN profile', () => {
    expect(validateGatewayProfile(HDPE_GATEWAY_PROFILE)).toEqual([]);
    expect(
      validateMqttConfig({
        mqtt: { brokerUrl: BROKER },
        payloadProfile: HDPE_GATEWAY_PROFILE,
      }),
    ).toEqual([]);
  });

  it.each([
    [{ topicPrefix: 'proact/Marun/hdpe' }, 'payloadProfile.topicPrefix'],
    [{ topicPrefix: 'proact/marun' }, 'payloadProfile.topicPrefix'],
    [{ topicPrefix: 'proact/marun/hdpe/#' }, 'payloadProfile.topicPrefix'],
    [{ topicPrefix: undefined }, 'payloadProfile.topicPrefix'],
    [{ topicTemplate: 'proact/{unit}' }, 'payloadProfile.topicTemplate'],
  ])('refuses %j naming %s', (change, named) => {
    const problems = validateGatewayProfile(profile(change));
    expect(problems.join('; ')).toContain(named);
  });

  it('accepts the legacy schemaVersion and eventIdPrefix of stored profiles unchecked (12 Dec 2026)', () => {
    for (const legacy of [
      { schemaVersion: '1.0', eventIdPrefix: 'MRN-HDPE-' },
      { schemaVersion: '1.1', eventIdPrefix: 'mrn-hdpe' },
    ]) {
      expect(validateGatewayProfile(profile(legacy))).toEqual([]);
    }
  });

  it('accepts a legacy monitoring block of any shape and ignores it (feed monitor removed 12 Dec 2026)', () => {
    for (const monitoring of [
      { plaUnits: ['Extruder1'], plaDueMinutes: 30, confirmDueMinutes: 120 },
      { plaDueMinutes: 0, cadence: 'shift' },
      'anything',
    ]) {
      expect(validateGatewayProfile(profile({ monitoring }))).toEqual([]);
    }
  });

  it('reads the topic prefix and drops the legacy keys', () => {
    const stored = {
      topicPrefix: 'proact/marun/hdpe',
      eventIdPrefix: 'MRN-HDPE-',
      monitoring: { plaUnits: ['Extruder1'] },
    };
    expect(gatewayProfileOf(stored)).toEqual({
      kind: 'gateway',
      topicPrefix: 'proact/marun/hdpe',
    });
  });
});

const EXACT_TOPICS = ['proact/marun/hdpe/pla', 'proact/marun/hdpe/downtime'];

describe('gateway transport defaults', () => {
  it('subscribes the exact topics of the prefix at QoS 1, clean start false, 64 KiB, when the block states nothing else', () => {
    expect(gatewayTransportDefaults('proact/marun/hdpe')).toEqual({
      topics: EXACT_TOPICS,
      qos: 1,
      cleanStart: false,
      maxMessageBytes: 65_536,
    });
    const { mqtt } = parseMqttConfig({
      mqtt: { brokerUrl: BROKER, qos: 0, cleanStart: true },
      payloadProfile: HDPE_GATEWAY_PROFILE,
    });
    expect(mqtt).toMatchObject({
      topics: EXACT_TOPICS,
      qos: 0,
      cleanStart: true,
      maxMessageBytes: 65_536,
    });
  });

  it('the topics always come from the prefix: a stored <prefix>/# or any other list is ignored', () => {
    for (const topics of [['proact/marun/hdpe/#'], ['proact/other/x/#']]) {
      const { mqtt } = parseMqttConfig({
        mqtt: { brokerUrl: BROKER, topics },
        payloadProfile: HDPE_GATEWAY_PROFILE,
      });
      expect(mqtt.topics).toEqual(EXACT_TOPICS);
    }
    // an invalid prefix is reported once, on the prefix; there are no topics to check
    expect(
      validateMqttConfig({
        mqtt: { brokerUrl: BROKER },
        payloadProfile: { ...HDPE_GATEWAY_PROFILE, topicPrefix: 'bad' },
      }),
    ).toEqual([
      'payloadProfile.topicPrefix: must be proact/<site>/<plant> (lower case letters, digits, - and _)',
    ]);
  });
});

describe('plant time zone of a gateway connection', () => {
  it("reads the tenant's IANA zone; none, blank or unknown is null", async () => {
    await expect(
      plantTimeZoneOf(managerWith('Asia/Tehran'), 't'),
    ).resolves.toBe('Asia/Tehran');
    for (const zone of [null, '  ', 'Mars/Olympus', undefined]) {
      await expect(plantTimeZoneOf(managerWith(zone), 't')).resolves.toBeNull();
    }
  });

  it('only a gateway profile refuses to start without it', () => {
    const gateway = { payloadProfile: HDPE_GATEWAY_PROFILE };
    const legacy = { payloadProfile: { kind: 'interval_event_json' } };
    expect(plantZoneProblem(gateway, null)).toBe(PLANT_ZONE_MISSING);
    expect(PLANT_ZONE_MISSING).toBe('plant time zone missing');
    expect(plantZoneProblem(gateway, 'Asia/Tehran')).toBeNull();
    expect(plantZoneProblem(legacy, null)).toBeNull();
    expect(plantZoneProblem({}, null)).toBeNull();
  });
});
