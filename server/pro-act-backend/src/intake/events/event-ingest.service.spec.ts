import { EventIngestService } from './event-ingest.service';
import { SourceEventContext, SourceIdentity } from './source-event';

const TENANT = '11111111-1111-4111-8111-111111111111';
const CONNECTION = '22222222-2222-4222-8222-222222222222';
const IDENTITY: SourceIdentity = {
  connectionId: CONNECTION,
  revision: 3,
  contentHash: 'sha256:abc',
};

/**
 * P3 3.3b (I03, P3-2): a gateway event is found by its connection and id, its identity goes into the insert of a
 * new event and is recorded after the source revision of a known one; PI and the legacy kinds keep the
 * tenant-wide lookup and carry no identity.
 */
describe('EventIngestService source identity', () => {
  let findOne: jest.Mock;
  let query: jest.Mock;
  let create: jest.Mock;
  let applySourceRevision: jest.Mock;
  let retract: jest.Mock;
  let service: EventIngestService;

  beforeEach(() => {
    findOne = jest.fn().mockResolvedValue(null);
    query = jest.fn().mockResolvedValue([]);
    create = jest.fn().mockResolvedValue({ id: 'new-event' });
    applySourceRevision = jest.fn().mockResolvedValue('revised');
    retract = jest.fn().mockResolvedValue({});
    const stub = (value: object): never => value as never;
    service = new EventIngestService(
      stub({ findOne, query }),
      stub({}),
      stub({ create }),
      stub({ applySourceRevision, retract }),
      stub({ defaultsFor: jest.fn().mockResolvedValue({}) }),
      stub({ activeRules: jest.fn().mockResolvedValue([]) }),
    );
  });

  const mqtt: SourceEventContext = {
    tenantId: TENANT,
    sourceSystem: 'MQTT',
    connectionId: CONNECTION,
  };
  const dto = {
    tenantId: TENANT,
    eventId: 'downtime:MRN-HDPE-EXT1-DT-1',
    eventType: 'ProductionLoss',
    source: 'MQTT',
    unitId: 'unit-1',
    startTime: '2026-11-03T12:05:03.000Z',
  };

  it('looks a gateway event up by tenant, connection and id, the oldest first', async () => {
    findOne.mockResolvedValue({ id: 'e1', sourceEventRevision: 2 });
    await expect(service.findSourceEvent(mqtt, 'pla:X')).resolves.toEqual({
      id: 'e1',
      sourceEventRevision: 2,
      sourceContentHash: null,
      retracted: false,
    });
    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenantId: TENANT,
          eventId: 'pla:X',
          sourceConnectionId: CONNECTION,
        },
        order: { createdAt: 'ASC', id: 'ASC' },
      }),
    );
  });

  it('reports a retracted event, so a revision after CANCELLED keeps it retracted (P3 3.5)', async () => {
    findOne.mockResolvedValue({
      id: 'e1',
      sourceEventRevision: 3,
      sourceContentHash: 'sha256:c',
      retractedAt: new Date('2026-11-03T13:00:00Z'),
    });
    query.mockResolvedValue([{ actor_kind: 'connector' }]);
    await expect(service.findSourceEvent(mqtt, 'pla:X')).resolves.toEqual({
      id: 'e1',
      sourceEventRevision: 3,
      sourceContentHash: 'sha256:c',
      retracted: true,
      retractedBy: 'source',
    });
    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({ retractedAt: true }) as unknown,
      }),
    );
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining(`"kind" = 'retraction'`),
      ['e1'],
    );
  });

  it.each([
    ['user', 'person'],
    ['system', 'person'],
    ['connector', 'source'],
  ])(
    'tells who retracted the event from the latest retraction revision (%s → %s)',
    async (actorKind, by) => {
      findOne.mockResolvedValue({
        id: 'e1',
        sourceEventRevision: 3,
        retractedAt: new Date('2026-11-03T13:00:00Z'),
      });
      query.mockResolvedValue([{ actor_kind: actorKind }]);
      await expect(
        service.findSourceEvent(mqtt, 'pla:X'),
      ).resolves.toMatchObject({ retracted: true, retractedBy: by });
    },
  );

  it('reads no retraction revision for an event that is not retracted', async () => {
    findOne.mockResolvedValue({ id: 'e1', sourceEventRevision: 2 });
    await service.findSourceEvent(mqtt, 'pla:X');
    expect(query).not.toHaveBeenCalled();
  });

  it.each<[string, SourceEventContext]>([
    ['PI', { tenantId: TENANT, sourceSystem: 'PI', connectionId: CONNECTION }],
    [
      'legacy MQTT',
      { tenantId: TENANT, sourceSystem: 'MQTT', connectionId: null },
    ],
  ])('keeps the tenant-wide lookup for %s', async (_, context) => {
    await service.findSourceEvent(context, 'web-id');
    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId: TENANT, eventId: 'web-id' },
      }),
    );
  });

  it('writes the identity of a new gateway event in its insert', async () => {
    const stored = await service.storeEvent(
      mqtt,
      dto,
      {},
      {
        end: null,
        sourceRevision: '3',
        identity: IDENTITY,
      },
    );
    expect(stored).toEqual({ outcome: 'created', eventId: 'new-event' });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: dto.eventId,
        sourceConnectionId: CONNECTION,
        sourceEventRevision: 3,
        sourceContentHash: 'sha256:abc',
      }),
      expect.anything(),
      {},
    );
    expect(query).not.toHaveBeenCalled();
  });

  it('records the identity after the source revision of a known event, also when nothing changed', async () => {
    findOne.mockResolvedValue({ id: 'e1', sourceEventRevision: 2 });
    applySourceRevision.mockResolvedValue('duplicate');
    const stored = await service.storeEvent(
      mqtt,
      dto,
      {},
      {
        end: null,
        sourceRevision: '3',
        identity: IDENTITY,
      },
    );
    expect(stored).toEqual({ outcome: 'unchanged', eventId: 'e1' });
    expect(applySourceRevision.mock.invocationCallOrder[0]).toBeLessThan(
      query.mock.invocationCallOrder[0],
    );
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('"source_event_revision" <= $3'),
      ['e1', CONNECTION, 3, 'sha256:abc'],
    );
  });

  it('a PI revision carries no identity and records none', async () => {
    findOne.mockResolvedValue({ id: 'e1' });
    const pi: SourceEventContext = { ...mqtt, sourceSystem: 'PI' };
    await service.storeEvent(
      pi,
      dto,
      {},
      {
        end: null,
        sourceRevision: null,
        identity: null,
      },
    );
    expect(applySourceRevision).toHaveBeenCalledTimes(1);
    expect(query).not.toHaveBeenCalled();
  });

  it('a stop that states its own axes keeps them; a reason code default wins over the stated schedule class', async () => {
    const coded = new EventIngestService(
      { findOne, query } as never,
      {} as never,
      { create } as never,
      { applySourceRevision } as never,
      {
        defaultsFor: jest.fn().mockResolvedValue({
          scheduleClass: {
            value: 'planned',
            source: 'code_default',
            ruleId: null,
            ruleVersion: null,
          },
        }),
      } as never,
      { activeRules: jest.fn().mockResolvedValue([]) } as never,
    );
    await coded.storeEvent(
      mqtt,
      {
        ...dto,
        reasonCodeId: 'reason-1',
        classification: {
          physicalType: 'downtime',
          scheduleClass: 'unplanned',
          oeeComponent: 'availability',
          impactMode: 'fractional',
        },
      },
      {},
      { end: null, sourceRevision: '1', identity: IDENTITY },
    );
    const [input] = create.mock.calls[0] as [Record<string, unknown>];
    expect(input.classification).toEqual({
      physicalType: 'downtime',
      scheduleClass: 'planned',
      oeeComponent: 'availability',
      impactMode: 'fractional',
    });
  });

  it('hands a gateway revision its coding (N1): reason, split, schedule class after the code default, capacity loss', async () => {
    findOne.mockResolvedValue({ id: 'e1', sourceEventRevision: 1 });
    const weights = [
      { reasonCodeId: 'reason-1', weight: '0.91406250' },
      { reasonCodeId: 'reason-2', weight: '0.08593750' },
    ];
    await service.storeEvent(
      mqtt,
      {
        ...dto,
        reasonCodeId: 'reason-1',
        reasonWeights: weights,
        impactFraction: 0.25,
        classification: { physicalType: 'downtime', scheduleClass: 'planned' },
      },
      { reason: 'MECH-VIBRATION', statedScheduleClass: 'planned' },
      { end: null, sourceRevision: '2', identity: IDENTITY },
    );
    expect(applySourceRevision).toHaveBeenCalledWith(
      'e1',
      expect.anything(),
      expect.objectContaining({
        sourceCoding: {
          reasonCodeId: 'reason-1',
          reasonToken: 'MECH-VIBRATION',
          recoding: {
            reasonCodeId: 'reason-1',
            reasonWeights: weights,
            scheduleClass: 'planned',
            impactFraction: 0.25,
          },
        },
      }),
      expect.any(Function),
    );
  });

  it('a gateway revision without a stated schedule class or capacity loss leaves them out of the coding', async () => {
    findOne.mockResolvedValue({ id: 'e1', sourceEventRevision: 1 });
    await service.storeEvent(
      mqtt,
      { ...dto, classification: { physicalType: 'production_loss' } },
      {},
      { end: null, sourceRevision: '2', identity: IDENTITY },
    );
    const [, , provenance] = applySourceRevision.mock.calls[0] as [
      unknown,
      unknown,
      { sourceCoding: { recoding: Record<string, unknown> } },
    ];
    expect(provenance.sourceCoding.recoding).toEqual({
      reasonCodeId: null,
      reasonWeights: null,
    });
  });

  const recodingOfCall = (): Record<string, unknown> => {
    const [, , provenance] = applySourceRevision.mock.calls[0] as [
      unknown,
      unknown,
      { sourceCoding: { recoding: Record<string, unknown> } },
    ];
    return provenance.sourceCoding.recoding;
  };

  it('a stop revision without a stated schedule class or a resolved reason never re-codes the class to the unknown fallback', async () => {
    findOne.mockResolvedValue({ id: 'e1', sourceEventRevision: 1 });
    await service.storeEvent(
      mqtt,
      {
        ...dto,
        classification: { physicalType: 'downtime', scheduleClass: 'unknown' },
      },
      { reason: null, statedScheduleClass: null },
      { end: null, sourceRevision: '2', identity: IDENTITY },
    );
    expect(recodingOfCall()).not.toHaveProperty('scheduleClass');
  });

  it('a schedule class from the resolved reason code default re-codes, also when the message states none', async () => {
    const coded = new EventIngestService(
      { findOne, query } as never,
      {} as never,
      { create } as never,
      { applySourceRevision } as never,
      {
        defaultsFor: jest.fn().mockResolvedValue({
          scheduleClass: {
            value: 'unplanned',
            source: 'code_default',
            ruleId: null,
            ruleVersion: null,
          },
        }),
      } as never,
      { activeRules: jest.fn().mockResolvedValue([]) } as never,
    );
    findOne.mockResolvedValue({ id: 'e1', sourceEventRevision: 1 });
    await coded.storeEvent(
      mqtt,
      {
        ...dto,
        reasonCodeId: 'reason-1',
        classification: { physicalType: 'downtime', scheduleClass: 'unknown' },
      },
      { reason: 'MECH-VIBRATION' },
      { end: null, sourceRevision: '2', identity: IDENTITY },
    );
    expect(recodingOfCall()).toMatchObject({ scheduleClass: 'unplanned' });
  });

  it('a PI revision carries no coding of its own (F2: codes are taken on create only)', async () => {
    findOne.mockResolvedValue({ id: 'e1' });
    await service.storeEvent(
      { ...mqtt, sourceSystem: 'PI' },
      { ...dto, reasonCodeId: 'reason-1' },
      {},
      { end: null, sourceRevision: null, identity: null },
    );
    const [, , provenance] = applySourceRevision.mock.calls[0] as [
      unknown,
      unknown,
      { sourceCoding: Record<string, unknown> },
    ];
    expect(provenance.sourceCoding).not.toHaveProperty('recoding');
  });

  it('retracts as the connector with the source revision', async () => {
    await service.retractEvent('e1', 'cancelled by the plant', '4');
    expect(retract).toHaveBeenCalledWith(
      'e1',
      expect.objectContaining({ kind: 'connector' }),
      'cancelled by the plant',
      '4',
    );
  });

  it('writes the declared production date and shift on the row as one idempotent UPDATE (4.1, A02)', async () => {
    await service.setDeclaredDay('row-1', {
      productionDate: '2026-11-03',
      shiftName: 'Day',
    });
    expect(query).toHaveBeenCalledWith(
      `UPDATE "production_events" SET "production_date" = $2, "shift_name" = $3 WHERE "id" = $1`,
      ['row-1', '2026-11-03', 'Day'],
    );
  });
});
