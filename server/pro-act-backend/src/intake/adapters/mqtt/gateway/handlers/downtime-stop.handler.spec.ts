import {
  contractSample,
  gatewayPacket,
  TOPIC,
} from '../../../../../../test/fixtures/mqtt/gateway';
import { NormalizationInput } from '../../../../normalization/normalization-handler';
import { aliasMapOf } from '../codes/alias-map';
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

/** A sample with the keys set to `undefined` left out (the contract has no null codes). */
function withoutUndefined(
  sample: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(sample).filter(([, value]) => value !== undefined),
  );
}

function inputOf(n: number, change: Record<string, unknown> = {}) {
  const decoded = gatewayDecoder.decode(
    gatewayPacket(
      TOPIC.downtime,
      withoutUndefined({ ...contractSample(n), ...change }),
      '2026-11-04T06:00:00Z',
    ),
  );
  if (!decoded.ok) throw new Error(decoded.detail);
  return {
    envelope: decoded.envelope,
    raw: {},
    canonicalEventId: null,
  } as unknown as NormalizationInput;
}

/** `downtime_stop` effects of the code mapping (06 §4.2): unknown codes never refuse the stop. */
describe('DowntimeStopHandler code mapping', () => {
  let events: Record<string, jest.Mock>;
  let codes: Record<string, jest.Mock>;
  let handler: DowntimeStopHandler;
  const scope = { tenantId: 't', connectionId: 'c', aliases: aliasMapOf([]) };

  beforeEach(() => {
    events = {
      findSourceEvent: jest.fn().mockResolvedValue(null),
      storeEvent: jest
        .fn()
        .mockResolvedValue({ outcome: 'created', eventId: 'e-1' }),
      reviewStatedDate: jest.fn().mockResolvedValue(undefined),
    };
    codes = {
      scopeOf: jest.fn().mockResolvedValue(scope),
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

  it('sample 4: the stop on its equipment, coded, the stated axes and capacity loss as source facts', async () => {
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
      statedScheduleClass: 'unplanned',
      capacityLossFraction: null,
    });
    expect(codes.reason).toHaveBeenCalledWith(
      scope,
      'MECH-VIBRATION',
      new Date('2026-11-03T12:05:03Z'),
    );
  });

  it('compares the stored stop’s plant date with the stated production date (P4 4.7)', async () => {
    await handler.handle(inputOf(4, { production_date: '2026-11-02' }));
    expect(events.reviewStatedDate).toHaveBeenCalledWith('e-1', '2026-11-02');
  });

  it('an unknown equipment keeps the stop on the unit with a linked unknown_equipment', async () => {
    codes.equipment.mockResolvedValue(unknown('EXT1-XX'));
    const result = await handler.handle(
      inputOf(4, { equipment_code: 'EXT1-XX' }),
    );
    const [, dto] = stored();
    expect(dto.unitId).toBe('u-ext1');
    expect(dto.assetId).toBeUndefined();
    expect(result).toMatchObject({
      status: 'applied',
      quarantines: [
        {
          errorCode: 'unknown_equipment',
          detail: { field: 'equipment_code', delivered: 'EXT1-XX' },
        },
      ],
    });
  });

  it('an unknown reason (PROC-KILL) leaves the stop uncoded with a linked unknown_code', async () => {
    codes.reason.mockResolvedValue(unknown('PROC-KILL'));
    const result = await handler.handle(
      inputOf(4, { reason_code: 'PROC-KILL' }),
    );
    expect(stored()[1].reasonCodeId).toBeUndefined();
    expect(result).toMatchObject({
      quarantines: [
        {
          errorCode: 'unknown_code',
          detail: { field: 'reason_code', delivered: 'PROC-KILL' },
        },
      ],
    });
  });

  it('both unknown: two linked rows, one per code', async () => {
    codes.equipment.mockResolvedValue(unknown('EXT1-XX'));
    codes.reason.mockResolvedValue(unknown('PROC-KILL'));
    const result = await handler.handle(
      inputOf(4, { equipment_code: 'EXT1-XX', reason_code: 'PROC-KILL' }),
    );
    expect(
      result.status === 'applied' &&
        result.quarantines?.map((entry) => entry.errorCode),
    ).toEqual(['unknown_equipment', 'unknown_code']);
  });

  it('an unknown unit is quarantined unknown_unit (bind a unit alias, then replay)', async () => {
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

  it('a partial stop carries its capacity loss as the impact and as a source fact', async () => {
    await handler.handle(
      inputOf(4, { impact: 'partial', capacity_loss_fraction: 0.4 }),
    );
    const [, dto, facts] = stored();
    expect(dto.impactFraction).toBe(0.4);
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
