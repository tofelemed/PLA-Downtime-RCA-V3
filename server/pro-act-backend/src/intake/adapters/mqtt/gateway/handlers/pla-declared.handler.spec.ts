import {
  contractSample,
  gatewayPacket,
  otExample,
  TOPIC,
} from '../../../../../../test/fixtures/mqtt/gateway';
import {
  LinkedQuarantine,
  NormalizationInput,
  NormalizationResult,
} from '../../../../normalization/normalization-handler';
import { gatewayDecoder } from '../gateway.decoder';
import { PlaDeclaredHandler } from './pla-declared.handler';

const REASON_IDS: Readonly<Record<string, string>> = {
  'MECH-VIBRATION': 'r-mech',
  'SPEED-LOSS': 'r-speed',
  'FEED-STARVED': 'r-feed',
  'PROC-SCREEN': 'r-screen',
};

function inputOf(n: number, change: Record<string, unknown> = {}) {
  // received after every sample's period closed (no future instant)
  return inputOfMessage(
    { ...contractSample(n), ...change },
    '2026-11-05T03:20:01Z',
  );
}

function inputOfMessage(message: Record<string, unknown>, receivedAt: string) {
  const decoded = gatewayDecoder.decode(
    gatewayPacket(TOPIC.pla, message, receivedAt),
  );
  if (!decoded.ok) throw new Error(decoded.detail);
  return {
    envelope: decoded.envelope,
    raw: {},
    canonicalEventId: null,
  } as unknown as NormalizationInput;
}

const linked = (result: NormalizationResult): LinkedQuarantine[] =>
  result.status === 'applied' ? (result.quarantines ?? []) : [];

/** `<prefix>/pla` effects of the code look-ups and the reason split (P3-6); unknown codes open no row. */
describe('PlaDeclaredHandler', () => {
  let events: Record<string, jest.Mock>;
  let codes: Record<string, jest.Mock>;
  let query: jest.Mock;
  let handler: PlaDeclaredHandler;
  const scope = expect.objectContaining({
    connectionId: expect.any(String) as unknown,
  }) as unknown;

  beforeEach(() => {
    events = {
      findSourceEvent: jest.fn().mockResolvedValue(null),
      storeEvent: jest
        .fn()
        .mockResolvedValue({ outcome: 'created', eventId: 'e-1' }),
      setDeclaredDay: jest.fn().mockResolvedValue(undefined),
      reviewDeclaredDay: jest.fn().mockResolvedValue(undefined),
      retractEvent: jest.fn().mockResolvedValue(undefined),
      markSourceIdentity: jest.fn().mockResolvedValue(undefined),
    };
    codes = {
      unit: jest.fn().mockResolvedValue({
        status: 'resolved',
        id: 'u-ext1',
        code: 'Extruder1',
      }),
      product: jest
        .fn()
        .mockResolvedValue({ status: 'resolved', id: 'p-1', code: 'HD5502' }),
      reason: jest.fn((_scope: unknown, code: string) =>
        Promise.resolve(
          REASON_IDS[code]
            ? { status: 'resolved', id: REASON_IDS[code], code }
            : { status: 'unknown', delivered: code },
        ),
      ),
    };
    query = jest.fn().mockResolvedValue([{ quantity_uom: 't' }]);
    handler = new PlaDeclaredHandler(
      { register: jest.fn() } as never,
      events as never,
      codes as never,
      { query } as never,
    );
  });

  const stored = () =>
    events.storeEvent.mock.calls[0] as [
      unknown,
      Record<string, unknown>,
      Record<string, unknown>,
    ];

  it('the OT document PLA: the Day shift loss in tonnes, coded by its split, its day and shift on the row', async () => {
    const result = await handler.handle(
      inputOfMessage(otExample('pla-day-shift'), '2026-12-11T14:31:00Z'),
    );
    expect(result).toEqual({
      status: 'applied',
      outcome: 'created',
      canonicalEventId: 'e-1',
    });
    const [, dto, facts] = stored();
    expect(dto).toMatchObject({
      eventId: 'pla:HDPE-EXT1-PLA-20261211-DAY-SHIFT',
      unitId: 'u-ext1',
      startTime: '2026-12-11T02:30:00.000Z',
      endTime: '2026-12-11T14:30:00.000Z',
      quantity: 14.6,
      quantityUom: 't',
      reasonCodeId: 'r-mech',
      declaredFigures: {
        planned: 336,
        actual: 321.4,
        shortfall: 14.6,
        uom: 't',
        measurementQuality: null,
        weigherFault: null,
        sourceStatus: 'DETECTED',
      },
    });
    expect(facts).toEqual({
      productionDate: '2026-12-11',
      shiftName: 'Day',
      cadence: 'shift',
      productCode: 'HD5502',
      reasonSplit: [
        { reasonCode: 'MECH-VIBRATION', quantity: 11.7, uom: 't' },
        { reasonCode: 'SPEED-LOSS', quantity: 2.9, uom: 't' },
      ],
    });
    expect(events.setDeclaredDay).toHaveBeenCalledWith('e-1', {
      productionDate: '2026-12-11',
      shiftName: 'Day',
    });
  });

  it('estimated: true is a weigher fault with the actual substituted', async () => {
    await handler.handle(inputOf(2));
    expect(stored()[1].declaredFigures).toMatchObject({
      measurementQuality: 'SUBSTITUTED',
      weigherFault: true,
    });
  });

  it('sample 1 is created coded with its split, the primary reason the largest weight', async () => {
    const result = await handler.handle(inputOf(1));
    expect(linked(result)).toEqual([]);
    const [, dto, facts] = stored();
    expect(dto).toMatchObject({
      reasonCodeId: 'r-mech',
      reasonWeights: [
        { reasonCodeId: 'r-mech', weight: '0.80136986' },
        { reasonCodeId: 'r-speed', weight: '0.19863014' },
      ],
    });
    expect(facts.reasonSplit).toEqual([
      { reasonCode: 'MECH-VIBRATION', quantity: 11.7, uom: 't' },
      { reasonCode: 'SPEED-LOSS', quantity: 2.9, uom: 't' },
    ]);
    expect(codes.reason).toHaveBeenCalledWith(
      scope,
      'MECH-VIBRATION',
      new Date('2026-11-03T02:30:00Z'),
    );
  });

  it('sample 2 prefills its partial split with no reason code, so it stays uncoded (decision 15, no quarantine)', async () => {
    const result = await handler.handle(inputOf(2));
    expect(linked(result)).toEqual([]);
    const [, dto, facts] = stored();
    expect(dto.reasonCodeId).toBeUndefined();
    expect(dto.reasonWeights).toEqual([
      { reasonCodeId: 'r-feed', weight: '0.50000000' },
      { reasonCodeId: 'r-screen', weight: '0.35000000' },
    ]);
    expect(facts.reasonSplit).toEqual([
      { reasonCode: 'FEED-STARVED', quantity: 27, uom: 't' },
      { reasonCode: 'PROC-SCREEN', quantity: 18.9, uom: 't' },
    ]);
  });

  it('a split with an unknown code stays uncoded, the code kept in the split fact, no rejected row', async () => {
    const result = await handler.handle(
      inputOf(1, {
        reasons: [
          { reason_code: 'MECH-VIBRATION', quantity_t: 11.7 },
          { reason_code: 'PROC-KILL', quantity_t: 2.9 },
        ],
      }),
    );
    expect(stored()[1].reasonCodeId).toBeUndefined();
    expect(stored()[1].reasonWeights).toEqual([
      { reasonCodeId: 'r-mech', weight: '0.80136986' },
    ]);
    expect(stored()[2].reasonSplit).toEqual([
      { reasonCode: 'MECH-VIBRATION', quantity: 11.7, uom: 't' },
      { reasonCode: 'PROC-KILL', quantity: 2.9, uom: 't' },
    ]);
    expect(linked(result)).toEqual([]);
  });

  it('a split above the shortfall is reason_split_invalid and the event uncoded', async () => {
    const result = await handler.handle(
      inputOf(1, {
        reasons: [{ reason_code: 'MECH-VIBRATION', quantity_t: 15 }],
      }),
    );
    expect(stored()[1].reasonCodeId).toBeUndefined();
    expect(stored()[1].reasonWeights).toBeUndefined();
    expect(linked(result)).toEqual([
      expect.objectContaining({ errorCode: 'reason_split_invalid' }),
    ]);
  });

  it('a reason listed twice is reason_split_invalid', async () => {
    const result = await handler.handle(
      inputOf(1, {
        reasons: [
          { reason_code: 'MECH-VIBRATION', quantity_t: 7 },
          { reason_code: 'MECH-VIBRATION', quantity_t: 7 },
        ],
      }),
    );
    expect(linked(result).map((entry) => entry.errorCode)).toEqual([
      'reason_split_invalid',
    ]);
  });

  it('a one-reason split codes the reason alone (no weights)', async () => {
    await handler.handle(
      inputOf(1, {
        reasons: [{ reason_code: 'MECH-VIBRATION', quantity_t: 14.6 }],
      }),
    );
    expect(stored()[1]).toMatchObject({
      reasonCodeId: 'r-mech',
      reasonWeights: null,
    });
  });

  it('an unknown product opens no rejected row; the productCode fact keeps the delivered code', async () => {
    codes.product.mockResolvedValue({ status: 'unknown', delivered: 'HD9999' });
    const result = await handler.handle(inputOf(1, { product_code: 'HD9999' }));
    expect(stored()[2].productCode).toBe('HD9999');
    expect(linked(result)).toEqual([]);
  });

  it('a message without product_code looks no product up; the uom check reads the generic profiles', async () => {
    await handler.handle(inputOf(1, { product_code: undefined }));
    expect(codes.product).not.toHaveBeenCalled();
    expect(stored()[2].productCode).toBeNull();
    const [, params] = query.mock.calls[0] as [string, unknown[]];
    expect(params).toEqual([
      expect.any(String),
      'u-ext1',
      new Date('2026-11-03T02:30:00Z'),
      null,
    ]);
  });

  it('a uom other than the unit profile quantity_uom is a linked uom_mismatch, figures stored unconverted', async () => {
    query.mockResolvedValue([{ quantity_uom: 'kg' }]);
    const result = await handler.handle(inputOf(1));
    expect(linked(result).map((entry) => entry.errorCode)).toEqual([
      'uom_mismatch',
    ]);
    expect(stored()[1]).toMatchObject({ quantity: 14.6, quantityUom: 't' });
  });

  it('the uom check ignores case, and a unit without a profile is not checked', async () => {
    query.mockResolvedValue([{ quantity_uom: 'T' }]);
    expect(linked(await handler.handle(inputOf(1)))).toEqual([]);
    query.mockResolvedValue([]);
    expect(linked(await handler.handle(inputOf(1)))).toEqual([]);
  });

  it('the shift name fact is the delivered name (no shift alias)', async () => {
    await handler.handle(inputOf(1, { shift_name: 'Night' }));
    expect(stored()[2].shiftName).toBe('Night');
  });

  describe('production date and shift (4.1, I10; ruling pf 4.1)', () => {
    const storedAs = (n: number, revision: number) => ({
      id: 'e-9',
      sourceEventRevision: revision,
      sourceContentHash:
        inputOf(n).envelope.sourceControls?.mqtt?.contentHash ?? null,
    });

    it('a created shift loss gets the message date and shift', async () => {
      await handler.handle(inputOf(1));
      expect(events.setDeclaredDay).toHaveBeenCalledWith('e-1', {
        productionDate: '2026-11-03',
        shiftName: 'Day',
      });
    });

    it('a day loss (no shift_name) gets its date and no shift', async () => {
      await handler.handle(inputOf(2));
      expect(events.setDeclaredDay).toHaveBeenCalledWith('e-1', {
        productionDate: '2026-11-04',
        shiftName: null,
      });
      expect(events.reviewDeclaredDay).toHaveBeenCalledWith('e-1');
    });

    it('a revision writes the day again on the revised event', async () => {
      events.storeEvent.mockResolvedValue({
        outcome: 'updated',
        eventId: 'e-9',
      });
      await handler.handle(inputOf(3));
      expect(events.setDeclaredDay).toHaveBeenCalledWith('e-9', {
        productionDate: '2026-11-03',
        shiftName: 'Day',
      });
    });

    it('a duplicate delivery repeats it on the stored row (heals a crash, A02)', async () => {
      events.findSourceEvent.mockResolvedValue(storedAs(1, 1));
      const result = await handler.handle(inputOf(1));
      expect(result).toMatchObject({ outcome: 'duplicate' });
      expect(events.storeEvent).not.toHaveBeenCalled();
      expect(events.setDeclaredDay).toHaveBeenCalledWith('e-9', {
        productionDate: '2026-11-03',
        shiftName: 'Day',
      });
    });

    it('an older revision, a cancellation and an unknown unit write no day', async () => {
      events.findSourceEvent.mockResolvedValue(storedAs(1, 5));
      await handler.handle(inputOf(1));
      events.findSourceEvent.mockResolvedValue(storedAs(1, 1));
      await handler.handle(
        inputOf(1, { event_revision: 2, status: 'CANCELLED' }),
      );
      codes.unit.mockResolvedValue({ status: 'unknown', delivered: 'X' });
      await handler.handle(inputOf(1));
      expect(events.setDeclaredDay).not.toHaveBeenCalled();
    });
  });
});
