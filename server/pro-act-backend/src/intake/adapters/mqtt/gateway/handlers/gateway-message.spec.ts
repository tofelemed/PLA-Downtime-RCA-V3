import {
  contractSample,
  GATEWAY_CONNECTION_ID,
  gatewayPacket,
  TOPIC,
} from '../../../../../../test/fixtures/mqtt/gateway';
import { CanonicalEnvelope } from '../../../../envelope/canonical-envelope';
import { SourceEventRef } from '../../../../events/source-event';
import { gatewayDecoder } from '../gateway.decoder';
import {
  assetIdOf,
  GatewayEventDeps,
  GatewayEventDraft,
  writeGatewayEvent,
} from './gateway-message';

function envelopeOf(change: Record<string, unknown> = {}): CanonicalEnvelope {
  const decoded = gatewayDecoder.decode(
    gatewayPacket(
      TOPIC.downtime,
      { ...contractSample(4), ...change },
      '2026-11-03T12:05:30Z',
    ),
  );
  if (!decoded.ok) throw new Error(decoded.detail);
  return decoded.envelope;
}

/** The flow both gateway event handlers share (06 §4.3), with the event-ingest path stubbed. */
describe('writeGatewayEvent', () => {
  let events: Record<string, jest.Mock>;
  let query: jest.Mock;
  let build: jest.Mock;
  let deps: GatewayEventDeps;
  const envelope = envelopeOf();
  const hash = String(envelope.sourceControls?.mqtt?.contentHash);

  beforeEach(() => {
    events = {
      findSourceEvent: jest.fn().mockResolvedValue(null),
      storeEvent: jest
        .fn()
        .mockResolvedValue({ outcome: 'created', eventId: 'e-new' }),
      retractEvent: jest.fn().mockResolvedValue(undefined),
      markSourceIdentity: jest.fn().mockResolvedValue(undefined),
    };
    query = jest.fn().mockResolvedValue([{ id: 'unit-1', code: 'Extruder1' }]);
    build = jest.fn().mockResolvedValue({
      dto: { eventId: envelope.sourceObjectId },
      facts: { reason: 'MECH-VIBRATION' },
      end: null,
    });
    deps = { events: events as never, dataSource: { query } as never };
  });

  const draft = (
    change: Partial<GatewayEventDraft> = {},
  ): GatewayEventDraft => ({
    envelope,
    unitCode: 'Extruder1',
    revision: 1,
    cancelled: false,
    build,
    ...change,
  });
  const stored = (revision: number, contentHash = hash): SourceEventRef => ({
    id: 'e1',
    sourceEventRevision: revision,
    sourceContentHash: contentHash,
  });

  it('creates the event with the message identity, looked up by connection', async () => {
    await expect(writeGatewayEvent(deps, draft())).resolves.toEqual({
      status: 'applied',
      outcome: 'created',
      canonicalEventId: 'e-new',
    });
    expect(events.findSourceEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceSystem: 'MQTT',
        connectionId: GATEWAY_CONNECTION_ID,
      }),
      'downtime:MRN-HDPE-EXT1-DT-20261103T1205Z',
    );
    expect(build).toHaveBeenCalledWith('unit-1');
    expect(events.storeEvent).toHaveBeenCalledWith(
      expect.anything(),
      { eventId: envelope.sourceObjectId },
      { reason: 'MECH-VIBRATION' },
      {
        end: null,
        sourceRevision: '1',
        identity: {
          connectionId: GATEWAY_CONNECTION_ID,
          revision: 1,
          contentHash: hash,
        },
      },
    );
  });

  it.each([
    ['duplicate', stored(1)],
    ['out_of_order', stored(2)],
  ] as const)('a %s changes nothing', async (outcome, ref) => {
    events.findSourceEvent.mockResolvedValue(ref);
    await expect(writeGatewayEvent(deps, draft())).resolves.toEqual({
      status: 'applied',
      outcome,
      canonicalEventId: 'e1',
    });
    expect(build).not.toHaveBeenCalled();
    expect(events.storeEvent).not.toHaveBeenCalled();
    expect(events.markSourceIdentity).not.toHaveBeenCalled();
  });

  it('the stored revision with other content is order_conflict, the event untouched', async () => {
    events.findSourceEvent.mockResolvedValue(stored(1, 'sha256:other'));
    await expect(writeGatewayEvent(deps, draft())).resolves.toMatchObject({
      status: 'quarantined',
      errorCode: 'order_conflict',
      detail: { sourceRevision: '1' },
    });
    expect(events.storeEvent).not.toHaveBeenCalled();
  });

  it('CANCELLED retracts, then records the identity (so a late lower revision stays out_of_order)', async () => {
    events.findSourceEvent.mockResolvedValue(stored(2));
    const result = await writeGatewayEvent(
      deps,
      draft({ revision: 4, cancelled: true }),
    );
    expect(result).toEqual({
      status: 'applied',
      outcome: 'retracted',
      canonicalEventId: 'e1',
    });
    expect(events.retractEvent).toHaveBeenCalledWith(
      'e1',
      expect.any(String),
      '4',
    );
    expect(events.markSourceIdentity).toHaveBeenCalledWith('e1', {
      connectionId: GATEWAY_CONNECTION_ID,
      revision: 4,
      contentHash: hash,
    });
    expect(events.retractEvent.mock.invocationCallOrder[0]).toBeLessThan(
      events.markSourceIdentity.mock.invocationCallOrder[0],
    );
    expect(events.storeEvent).not.toHaveBeenCalled();
  });

  it('CANCELLED for an event that does not exist creates nothing', async () => {
    await expect(
      writeGatewayEvent(deps, draft({ cancelled: true })),
    ).resolves.toEqual({
      status: 'applied',
      outcome: 'cancelled_unknown',
      canonicalEventId: null,
    });
    expect(events.retractEvent).not.toHaveBeenCalled();
    expect(events.storeEvent).not.toHaveBeenCalled();
  });

  it('an unknown unit is quarantined before the event is looked up', async () => {
    query.mockResolvedValue([]);
    await expect(
      writeGatewayEvent(deps, draft({ unitCode: 'EXT9' })),
    ).resolves.toMatchObject({
      status: 'quarantined',
      errorCode: 'unknown_unit',
      detail: { field: 'unit_code', delivered: 'EXT9' },
    });
    expect(events.findSourceEvent).not.toHaveBeenCalled();
  });

  it('matches the unit code ignoring case, the exact spelling first', async () => {
    query.mockResolvedValue([
      { id: 'unit-lower', code: 'extruder1' },
      { id: 'unit-1', code: 'Extruder1' },
    ]);
    await writeGatewayEvent(deps, draft());
    expect(build).toHaveBeenCalledWith('unit-1');
    query.mockResolvedValue([{ id: 'unit-2', code: 'POLY1' }]);
    await writeGatewayEvent(deps, draft({ unitCode: 'poly1' }));
    expect(build).toHaveBeenLastCalledWith('unit-2');
  });

  it('asks for the exact spelling first, so it is among the two rows however many case variants exist', async () => {
    await writeGatewayEvent(deps, draft());
    expect(query).toHaveBeenCalledWith(
      expect.stringMatching(
        /lower\("code"\) = lower\(\$2\) ORDER BY \("code" = \$2\) DESC LIMIT 2$/,
      ),
      [envelope.tenantId, 'Extruder1'],
    );
    query.mockClear();
    await assetIdOf(
      { query } as never,
      { tenantId: 't1', unitId: 'unit-1' },
      'EXT1-GP',
    );
    expect(query).toHaveBeenCalledWith(
      expect.stringMatching(
        /lower\("code"\) = lower\(\$3\) ORDER BY \("code" = \$3\) DESC LIMIT 2$/,
      ),
      ['t1', 'unit-1', 'EXT1-GP'],
    );
  });

  it('a gateway envelope without its content hash is a defect: it throws before the event is looked up', async () => {
    const controls = { ...envelope.sourceControls?.mqtt };
    delete controls.contentHash;
    const noHash = { ...envelope, sourceControls: { mqtt: controls } };
    await expect(
      writeGatewayEvent(deps, draft({ envelope: noHash })),
    ).rejects.toThrow(/content hash/);
    expect(events.findSourceEvent).not.toHaveBeenCalled();
    expect(events.storeEvent).not.toHaveBeenCalled();
  });

  it('keeps the linked quarantine of the write next to the applied event', async () => {
    const quarantine = {
      errorCode: 'unknown_code' as const,
      detail: { delivered: 'X' },
    };
    build.mockResolvedValue({ dto: {}, facts: {}, end: null, quarantine });
    await expect(writeGatewayEvent(deps, draft())).resolves.toEqual({
      status: 'applied',
      outcome: 'created',
      canonicalEventId: 'e-new',
      quarantine,
    });
  });
});
