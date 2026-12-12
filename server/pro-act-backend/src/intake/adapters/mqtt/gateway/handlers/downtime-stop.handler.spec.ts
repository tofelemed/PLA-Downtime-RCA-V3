import {
  contractSample,
  gatewayPacket,
  otExample,
  TOPIC,
} from '../../../../../../test/fixtures/mqtt/gateway';
import { NormalizationInput } from '../../../../normalization/normalization-handler';
import { gatewayDecoder } from '../gateway.decoder';
import { DowntimeStopHandler } from './downtime-stop.handler';

const resolved = (id: string, code: string) => ({
  status: 'resolved' as const,
  id,
  code,
});
const unknown = (delivered: string) => ({
  status: 'unknown' as const,
  delivered,
});

/** A sample with the keys set to `undefined` left out. */
function withoutUndefined(
  sample: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(sample).filter(([, value]) => value !== undefined),
  );
}

function inputOf(n: number, change: Record<string, unknown> = {}) {
  return inputOfMessage(
    withoutUndefined({ ...contractSample(n), ...change }),
    '2026-11-04T06:00:00Z',
  );
}

function inputOfMessage(message: Record<string, unknown>, receivedAt: string) {
  const decoded = gatewayDecoder.decode(
    gatewayPacket(TOPIC.downtime, message, receivedAt),
  );
  if (!decoded.ok) throw new Error(decoded.detail);
  return {
    envelope: decoded.envelope,
    raw: {},
    canonicalEventId: null,
  } as unknown as NormalizationInput;
}

/** `<prefix>/downtime` effects of the code look-ups: unknown codes never refuse the stop and open no row. */
describe('DowntimeStopHandler', () => {
  let events: Record<string, jest.Mock>;
  let codes: Record<string, jest.Mock>;
  let handler: DowntimeStopHandler;

  beforeEach(() => {
    events = {
      findSourceEvent: jest.fn().mockResolvedValue(null),
      storeEvent: jest
        .fn()
        .mockResolvedValue({ outcome: 'created', eventId: 'e-1' }),
    };
    codes = {
      unit: jest.fn().mockResolvedValue(resolved('u-ext1', 'Extruder1')),
      equipment: jest.fn().mockResolvedValue(resolved('a-gp', 'EXT1-GP')),
      reason: jest.fn().mockResolvedValue(resolved('r-mech', 'MECH-VIBRATION')),
    };
    handler = new DowntimeStopHandler(
      { register: jest.fn() } as never,
      events as never,
      codes as never,
    );
  });

  const stored = () =>
    events.storeEvent.mock.calls[0] as [
      unknown,
      Record<string, unknown>,
      Record<string, unknown>,
    ];

  const scope = expect.objectContaining({
    connectionId: expect.any(String) as unknown,
  }) as unknown;

  it('the OT document stop: opened full stop on its equipment, coded at its start; closed by revision 2', async () => {
    await handler.handle(
      inputOfMessage(otExample('downtime-open'), '2026-12-11T05:42:05Z'),
    );
    const [, opened, facts] = stored();
    expect(opened).toMatchObject({
      eventId: 'downtime:HDPE-EXT1-DT-20261211-001',
      unitId: 'u-ext1',
      assetId: 'a-gp',
      reasonCodeId: 'r-mech',
      startTime: '2026-12-11T05:42:00.000Z',
      description: 'Melt gear pump trip',
      classification: {
        physicalType: 'downtime',
        scheduleClass: 'unknown',
        impactMode: 'full_stop',
      },
    });
    expect(opened.endTime).toBeUndefined();
    expect(facts).toEqual({
      reason: 'MECH-VIBRATION',
      equipmentCode: 'EXT1-GP',
      capacityLossFraction: null,
    });
    await handler.handle(
      inputOfMessage(otExample('downtime-closed'), '2026-12-11T06:17:05Z'),
    );
    const [, closed, , options] = events.storeEvent.mock.calls[1] as [
      unknown,
      Record<string, unknown>,
      unknown,
      { end: Date; sourceRevision: string },
    ];
    expect(closed.endTime).toBe('2026-12-11T06:17:00.000Z');
    expect(options).toMatchObject({
      end: new Date('2026-12-11T06:17:00Z'),
      sourceRevision: '2',
    });
  });

  it('sample 4: the stop on its equipment, coded, the codes and capacity loss as source facts', async () => {
    const result = await handler.handle(inputOf(4));
    expect(result).toEqual({
      status: 'applied',
      outcome: 'created',
      canonicalEventId: 'e-1',
    });
    const [, dto, facts] = stored();
    expect(dto).toMatchObject({
      unitId: 'u-ext1',
      assetId: 'a-gp',
      reasonCodeId: 'r-mech',
    });
    expect(facts).toMatchObject({
      reason: 'MECH-VIBRATION',
      equipmentCode: 'EXT1-GP',
      capacityLossFraction: null,
    });
    expect(codes.reason).toHaveBeenCalledWith(
      scope,
      'MECH-VIBRATION',
      new Date('2026-11-03T12:05:03Z'),
    );
  });

  it('an unknown equipment keeps the stop on the unit, the code as a fact, no rejected row', async () => {
    codes.equipment.mockResolvedValue(unknown('EXT1-XX'));
    const result = await handler.handle(
      inputOf(4, { equipment_code: 'EXT1-XX' }),
    );
    const [, dto, facts] = stored();
    expect(dto.unitId).toBe('u-ext1');
    expect(dto.assetId).toBeUndefined();
    expect(facts.equipmentCode).toBe('EXT1-XX');
    expect(result).toEqual({
      status: 'applied',
      outcome: 'created',
      canonicalEventId: 'e-1',
    });
  });

  it('an unknown reason (PROC-KILL) leaves the stop uncoded, the code as a fact, no rejected row', async () => {
    codes.reason.mockResolvedValue(unknown('PROC-KILL'));
    const result = await handler.handle(
      inputOf(4, { reason_code: 'PROC-KILL' }),
    );
    expect(stored()[1].reasonCodeId).toBeUndefined();
    expect(stored()[2].reason).toBe('PROC-KILL');
    expect(result).not.toHaveProperty('quarantines');
  });

  it('an unknown unit is quarantined unknown_unit (the message is rejected)', async () => {
    codes.unit.mockResolvedValue(unknown('EXT1'));
    await expect(
      handler.handle(inputOf(4, { unit_code: 'EXT1' })),
    ).resolves.toMatchObject({
      status: 'quarantined',
      errorCode: 'unknown_unit',
      detail: { delivered: 'EXT1' },
    });
    expect(events.storeEvent).not.toHaveBeenCalled();
  });

  it('a capacity_loss_fraction makes a slowdown: partial impact, the loss as the impact and as a source fact', async () => {
    await handler.handle(inputOf(4, { capacity_loss_fraction: 0.4 }));
    const [, dto, facts] = stored();
    expect(dto.impactFraction).toBe(0.4);
    expect(dto.classification).toMatchObject({ impactMode: 'fractional' });
    expect(facts.capacityLossFraction).toBe(0.4);
  });

  it('a stop without equipment or reason looks neither up', async () => {
    await handler.handle(
      inputOf(4, { equipment_code: undefined, reason_code: undefined }),
    );
    expect(codes.equipment).not.toHaveBeenCalled();
    expect(codes.reason).not.toHaveBeenCalled();
  });
});
