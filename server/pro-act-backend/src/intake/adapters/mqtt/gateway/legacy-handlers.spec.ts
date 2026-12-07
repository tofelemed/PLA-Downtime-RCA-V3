import {
  contractSample,
  gatewayPacket,
  TOPIC,
} from '../../../../../test/fixtures/mqtt/gateway';
import { resetAppConfigForTests } from '../../../../config/app-config';
import { MeasurementHandler } from '../../../../signals/measurement.handler';
import { CanonicalEnvelope } from '../../../envelope/canonical-envelope';
import { NormalizationHandler } from '../../../normalization/normalization-handler';
import { MqttIntervalEventHandler } from '../handlers/mqtt-interval-event.handler';
import { MqttStateHandler } from '../handlers/mqtt-state.handler';
import {
  decodeOk,
  EVENT,
  events,
  MEASUREMENT_PROFILE,
  MEASUREMENT_TOPICS,
  SAMPLE,
  STATE,
  STATE_PROFILE,
  UNIT,
} from '../profiles/decode-spec-support';
import { gatewayDecoder } from './gateway.decoder';

// the legacy envelopes below come from legacy profile kinds, switched off by default (P3 3.2)
process.env.LEGACY_INTAKE_ENABLED = 'true';
resetAppConfigForTests();

const handlers: Record<string, NormalizationHandler> = {
  measurement: new MeasurementHandler({} as never, {} as never, {} as never),
  interval: new MqttIntervalEventHandler(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  ),
  state: new MqttStateHandler({} as never, {} as never),
};

function gatewayEnvelope(topic: string, n: number): CanonicalEnvelope {
  const result = gatewayDecoder.decode(
    gatewayPacket(topic, contractSample(n), '2026-11-05T03:20:01Z'),
  );
  if (!result.ok) throw new Error(`${result.code}: ${result.detail}`);
  return result.envelope;
}

describe('legacy MQTT handlers leave gateway envelopes alone (P3 3.3a)', () => {
  it.each([
    ['pla_declared', TOPIC.pla, 1],
    ['downtime_stop', TOPIC.downtime, 4],
    ['measurement', TOPIC.measurement('Extruder1'), 8],
    ['gateway_status', TOPIC.status, 10],
  ])('no legacy handler supports %s', (_type, topic, n) => {
    const envelope = gatewayEnvelope(topic, n);
    expect(
      Object.entries(handlers)
        .filter(([, handler]) => handler.supports(envelope))
        .map(([name]) => name),
    ).toEqual([]);
  });

  it('a measurement envelope without values.sample is not the measurement handler’s', () => {
    const envelope = gatewayEnvelope(TOPIC.measurement('Extruder1'), 8);
    const controls = { ...envelope.sourceControls?.mqtt };
    delete controls.messageType;
    expect(
      handlers.measurement.supports({
        ...envelope,
        sourceControls: { mqtt: controls },
      }),
    ).toBe(false);
  });

  it('the legacy envelopes keep their handlers', () => {
    expect(handlers.interval.supports(decodeOk(events(EVENT)))).toBe(true);
    const sample = decodeOk(
      { topic: `${UNIT}/measurements/throughput`, payload: SAMPLE },
      {
        mqtt: { topics: MEASUREMENT_TOPICS },
        payloadProfile: MEASUREMENT_PROFILE,
      },
    );
    expect(handlers.measurement.supports(sample)).toBe(true);
    const state = decodeOk(
      { topic: `${UNIT}/state`, payload: STATE },
      {
        mqtt: { topics: ['proact/v1/+/+/+/+/state'] },
        payloadProfile: STATE_PROFILE,
      },
    );
    expect(handlers.state.supports(state)).toBe(true);
  });
});
