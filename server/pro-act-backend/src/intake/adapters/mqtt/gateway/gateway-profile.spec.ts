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
  it('accepts the HDPE-TRAIN profile, while LEGACY_INTAKE_ENABLED is off', () => {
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
    [{ eventIdPrefix: 'MRN-HDPE' }, 'payloadProfile.eventIdPrefix'],
    [{ eventIdPrefix: 'mrn-hdpe-' }, 'payloadProfile.eventIdPrefix'],
    [{ schemaVersion: '1.1' }, 'payloadProfile.schemaVersion'],
    [{ schemaVersion: undefined }, 'payloadProfile.schemaVersion'],
    [{ topicTemplate: 'proact/{unit}' }, 'payloadProfile.topicTemplate'],
    [
      { monitoring: { plaUnits: 'Extruder1' } },
      'payloadProfile.monitoring.plaUnits',
    ],
    [
      {
        monitoring: {
          plaUnits: Array.from({ length: 21 }, (_, i) => `U${i}`),
        },
      },
      'payloadProfile.monitoring.plaUnits: at most 20',
    ],
    [
      { monitoring: { plaUnits: ['Extruder1', 'Extruder1'] } },
      'payloadProfile.monitoring.plaUnits[1]',
    ],
    [
      { monitoring: { plaDueMinutes: 0 } },
      'payloadProfile.monitoring.plaDueMinutes',
    ],
    [
      { monitoring: { plaDueMinutes: 1441 } },
      'payloadProfile.monitoring.plaDueMinutes',
    ],
    [
      { monitoring: { confirmDueMinutes: 10_081 } },
      'payloadProfile.monitoring.confirmDueMinutes',
    ],
    [{ monitoring: { cadence: 'shift' } }, 'payloadProfile.monitoring.cadence'],
  ])('refuses %j naming %s', (change, named) => {
    const problems = validateGatewayProfile(profile(change));
    expect(problems.join('; ')).toContain(named);
  });

  it('keeps the boundaries: 20 PLA units, 1–1440 and 1–10080 minutes', () => {
    expect(
      validateGatewayProfile(
        profile({
          monitoring: {
            plaUnits: Array.from({ length: 20 }, (_, i) => `U${i}`),
            plaDueMinutes: 1440,
            confirmDueMinutes: 10_080,
          },
        }),
      ),
    ).toEqual([]);
    expect(
      validateGatewayProfile(
        profile({ monitoring: { plaDueMinutes: 1, confirmDueMinutes: 1 } }),
      ),
    ).toEqual([]);
  });

  it('refuses topic filters that cannot reach the prefix', () => {
    expect(
      validateMqttConfig({
        mqtt: { brokerUrl: BROKER, topics: ['proact/other/hdpe/#'] },
        payloadProfile: HDPE_GATEWAY_PROFILE,
      }),
    ).toEqual([
      'payloadProfile.topicPrefix: no topic filter of mqtt.topics reaches proact/marun/hdpe/#',
    ]);
  });

  it('applies the monitoring defaults (30 and 120 minutes, no PLA unit)', () => {
    expect(
      gatewayProfileOf({
        topicPrefix: 'proact/marun/hdpe',
        eventIdPrefix: 'MRN-HDPE-',
      }),
    ).toEqual({
      kind: 'gateway',
      schemaVersion: '1.0',
      topicPrefix: 'proact/marun/hdpe',
      eventIdPrefix: 'MRN-HDPE-',
      monitoring: { plaUnits: [], plaDueMinutes: 30, confirmDueMinutes: 120 },
    });
  });
});

describe('gateway transport defaults (06 §1.2)', () => {
  it('subscribes <topicPrefix>/# at QoS 1, clean start false, 64 KiB, when the block states nothing else', () => {
    expect(gatewayTransportDefaults('proact/marun/hdpe')).toEqual({
      topics: ['proact/marun/hdpe/#'],
      qos: 1,
      cleanStart: false,
      maxMessageBytes: 65_536,
    });
    const { mqtt } = parseMqttConfig({
      mqtt: { brokerUrl: BROKER, qos: 0, cleanStart: true },
      payloadProfile: HDPE_GATEWAY_PROFILE,
    });
    expect(mqtt).toMatchObject({
      topics: ['proact/marun/hdpe/#'],
      qos: 0,
      cleanStart: true,
      maxMessageBytes: 65_536,
    });
  });

  it('a stated topic list wins; a legacy profile still needs its topics', () => {
    const { mqtt } = parseMqttConfig({
      mqtt: { brokerUrl: BROKER, topics: ['proact/marun/hdpe/pla'] },
      payloadProfile: HDPE_GATEWAY_PROFILE,
    });
    expect(mqtt.topics).toEqual(['proact/marun/hdpe/pla']);
    expect(
      validateMqttConfig({
        mqtt: { brokerUrl: BROKER },
        payloadProfile: { ...HDPE_GATEWAY_PROFILE, topicPrefix: 'bad' },
      }),
    ).toContain('mqtt.topics: at least one topic filter is required');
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
