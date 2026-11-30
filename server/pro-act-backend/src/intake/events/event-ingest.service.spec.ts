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

  it('retracts as the connector with the source revision', async () => {
    await service.retractEvent('e1', 'cancelled by the plant', '4');
    expect(retract).toHaveBeenCalledWith(
      'e1',
      expect.objectContaining({ kind: 'connector' }),
      'cancelled by the plant',
      '4',
    );
  });
});
