import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  contractSample,
  gatewayPacket,
  TOPIC,
} from '../../../../../../test/fixtures/mqtt/gateway';
import { gatewayDecoder } from '../gateway.decoder';
import {
  DowntimeStopMessage,
  SCHEDULE_CLASSES,
  STOP_IMPACTS,
  STOP_STATUSES,
} from './downtime-stop';
import { GATEWAY_STATES, GatewayStatusMessage } from './gateway-status';
import {
  MEASUREMENT_QUALITY_FLAGS,
  PLA_CADENCES,
  PLA_STATUSES,
  PlaDeclaredMessage,
} from './pla-declared';
import { GATEWAY_MESSAGE_TYPES } from './registry';

const CONTRACTS = resolve(
  __dirname,
  ...Array<string>(8).fill('..'),
  'contracts',
  'mqtt',
  '1.0',
);
const contract = (type: string) =>
  JSON.parse(
    readFileSync(resolve(CONTRACTS, `${type}.schema.json`), 'utf8'),
  ) as {
    properties: Record<
      string,
      { enum?: string[]; properties?: Record<string, { enum?: string[] }> }
    >;
  };

/** Decodes a payload on its topic and returns the typed message of the envelope (fails the test otherwise). */
function messageOf<T>(topic: string, payload: Record<string, unknown>): T {
  const result = gatewayDecoder.decode(
    gatewayPacket(topic, payload, '2026-11-05T03:20:01Z'),
  );
  if (!result.ok) throw new Error(`${result.code}: ${result.detail}`);
  const type = String(
    payload.message_type,
  ) as keyof typeof GATEWAY_MESSAGE_TYPES;
  return GATEWAY_MESSAGE_TYPES[type].parse(
    result.envelope.provenance.rawPayload as Record<string, unknown>,
  ) as T;
}

const pla = (change: Record<string, unknown>) =>
  messageOf<PlaDeclaredMessage>(TOPIC.pla, { ...contractSample(1), ...change });
const stop = (change: Record<string, unknown>) =>
  messageOf<DowntimeStopMessage>(TOPIC.downtime, {
    ...contractSample(5),
    ...change,
  });

describe('message vocabularies are the schema enums (P3 3.3a fix 2)', () => {
  it('each TS vocabulary equals the published enum', () => {
    const plaFile = contract('pla_declared').properties;
    const stopFile = contract('downtime_stop').properties;
    expect([...PLA_STATUSES]).toEqual(plaFile.status.enum);
    expect([...PLA_CADENCES]).toEqual(plaFile.cadence.enum);
    expect([...MEASUREMENT_QUALITY_FLAGS]).toEqual(
      plaFile.measurement_quality.properties?.flag.enum,
    );
    expect([...STOP_STATUSES]).toEqual(stopFile.status.enum);
    expect([...SCHEDULE_CLASSES]).toEqual(stopFile.schedule_class.enum);
    expect([...STOP_IMPACTS]).toEqual(stopFile.impact.enum);
    expect([...GATEWAY_STATES]).toEqual(
      contract('gateway_status').properties.state.enum,
    );
  });

  it.each(PLA_STATUSES)('PLA status %s decodes', (status) => {
    expect(pla({ status }).status).toBe(status);
  });

  it.each(MEASUREMENT_QUALITY_FLAGS)(
    'PLA measurement flag %s decodes',
    (flag) => {
      const quality = { flag, weigher_fault: flag !== 'GOOD' };
      expect(pla({ measurement_quality: quality }).measurementQuality).toEqual({
        flag,
        weigherFault: flag !== 'GOOD',
        note: null,
      });
    },
  );

  it.each(PLA_CADENCES)('PLA cadence %s decodes', (cadence) => {
    const message =
      cadence === 'shift'
        ? pla({})
        : messageOf<PlaDeclaredMessage>(TOPIC.pla, contractSample(2));
    expect([message.cadence, message.shiftName]).toEqual(
      cadence === 'shift' ? ['shift', 'Day'] : ['day', null],
    );
  });

  it('a negative shortfall (overproduction) decodes signed', () => {
    const message = pla({
      actual_good: { value: 339.2, uom: 't' },
      shortfall: { value: -3.2, uom: 't' },
      reasons: undefined,
    });
    expect(message.shortfall).toEqual({ value: -3.2, uom: 't' });
    expect(message.reasons).toBeNull();
  });

  it.each(STOP_STATUSES)('downtime status %s decodes', (status) => {
    const change = status === 'OPEN' ? { end_time: null } : {};
    expect(stop({ status, ...change })).toMatchObject({ status });
  });

  it.each(SCHEDULE_CLASSES)('downtime schedule class %s decodes', (cls) => {
    expect(stop({ schedule_class: cls }).scheduleClass).toBe(cls);
  });

  it.each(STOP_IMPACTS)('downtime impact %s decodes', (impact) => {
    const fraction =
      impact === 'partial' ? { capacity_loss_fraction: 0.4 } : {};
    expect(stop({ impact, ...fraction })).toMatchObject({
      impact,
      capacityLossFraction: impact === 'partial' ? 0.4 : null,
    });
  });

  it.each(GATEWAY_STATES)('gateway state %s decodes', (state) => {
    const message = messageOf<GatewayStatusMessage>(TOPIC.status, {
      ...contractSample(10),
      state,
    });
    expect(message.state).toBe(state);
  });
});
