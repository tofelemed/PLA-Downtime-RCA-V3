import {
  contractSample,
  GATEWAY_CONNECTION_ID,
  gatewayPacket,
  TOPIC,
} from '../../../../../../test/fixtures/mqtt/gateway';
import { CanonicalEnvelope } from '../../../../envelope/canonical-envelope';
import { SourceEventRef } from '../../../../events/source-event';
import { aliasMapOf } from '../codes/alias-map';
import { gatewayDecoder } from '../gateway.decoder';
import {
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
  let codes: Record<string, jest.Mock>;
  let build: jest.Mock;
  let deps: GatewayEventDeps;
  const envelope = envelopeOf();
  const hash = String(envelope.sourceControls?.mqtt?.contentHash);
  const scope = {
    tenantId: envelope.tenantId,
    connectionId: GATEWAY_CONNECTION_ID,
    aliases: aliasMapOf([]),
  };

  beforeEach(() => {
    events = {
      findSourceEvent: jest.fn().mockResolvedValue(null),
      storeEvent: jest
        .fn()
        .mockResolvedValue({ outcome: 'created', eventId: 'e-new' }),
      retractEvent: jest.fn().mockResolvedValue(undefined),
      markSourceIdentity: jest.fn().mockResolvedValue(undefined),
    };
    codes = {
      scopeOf: jest.fn().mockResolvedValue(scope),
      unit: jest.fn().mockResolvedValue({
        status: 'resolved',
        id: 'unit-1',
        code: 'Extruder1',
      }),
    };
    build = jest.fn().mockResolvedValue({
      dto: { eventId: envelope.sourceObjectId },
      facts: { reason: 'MECH-VIBRATION' },
      end: null,
    });
    deps = { events: events as never, codes: codes as never };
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
    expect(build).toHaveBeenCalledWith({ unitId: 'unit-1', scope });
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

  it('a higher revision after a person retracted the event keeps it retracted and names no cancelled revision', async () => {
    events.findSourceEvent.mockResolvedValue({
      ...stored(4),
      retracted: true,
      retractedBy: 'person',
    });
    await expect(
      writeGatewayEvent(deps, draft({ revision: 5 })),
    ).resolves.toEqual({
      status: 'quarantined',
      outcome: 'after_retraction',
      errorCode: 'order_conflict',
      detail: {
        reason:
          'Revision 5 arrived after a person retracted the event in Traverse Forge; the event stays retracted',
        sourceRevision: '5',
      },
    });
    expect(events.storeEvent).not.toHaveBeenCalled();
    expect(events.markSourceIdentity).not.toHaveBeenCalled();
  });

  it('a higher revision after CANCELLED keeps the event retracted and opens order_conflict', async () => {
    events.findSourceEvent.mockResolvedValue({
      ...stored(4),
      retracted: true,
      retractedBy: 'source',
    });
    await expect(
      writeGatewayEvent(deps, draft({ revision: 5 })),
    ).resolves.toEqual({
      status: 'quarantined',
      outcome: 'after_cancel',
      errorCode: 'order_conflict',
      detail: {
        reason:
          'Revision 5 arrived after the event was cancelled at revision 4; the event stays retracted',
        sourceRevision: '5',
        cancelledRevision: '4',
      },
    });
    expect(build).not.toHaveBeenCalled();
    expect(events.storeEvent).not.toHaveBeenCalled();
    expect(events.retractEvent).not.toHaveBeenCalled();
    expect(events.markSourceIdentity).not.toHaveBeenCalled();
  });

  it('a higher CANCELLED revision of a retracted event is retracted again (idempotent)', async () => {
    events.findSourceEvent.mockResolvedValue({ ...stored(4), retracted: true });
    await expect(
      writeGatewayEvent(deps, draft({ revision: 5, cancelled: true })),
    ).resolves.toMatchObject({ status: 'applied', outcome: 'retracted' });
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
    codes.unit.mockResolvedValue({ status: 'unknown', delivered: 'EXT9' });
    await expect(
      writeGatewayEvent(deps, draft({ unitCode: 'EXT9' })),
    ).resolves.toMatchObject({
      status: 'quarantined',
      errorCode: 'unknown_unit',
      detail: { field: 'unit_code', delivered: 'EXT9' },
    });
    expect(events.findSourceEvent).not.toHaveBeenCalled();
  });

  it('looks the unit up after the connection aliases, read once for the message', async () => {
    await writeGatewayEvent(deps, draft({ unitCode: 'EXT1' }));
    expect(codes.scopeOf).toHaveBeenCalledTimes(1);
    expect(codes.scopeOf).toHaveBeenCalledWith(envelope);
    expect(codes.unit).toHaveBeenCalledWith(scope, 'EXT1');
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

  it('keeps the linked quarantines of the write next to the applied event', async () => {
    const quarantines = [
      { errorCode: 'unknown_equipment' as const, detail: { delivered: 'Y' } },
      { errorCode: 'unknown_code' as const, detail: { delivered: 'X' } },
    ];
    build.mockResolvedValue({ dto: {}, facts: {}, end: null, quarantines });
    await expect(writeGatewayEvent(deps, draft())).resolves.toEqual({
      status: 'applied',
      outcome: 'created',
      canonicalEventId: 'e-new',
      quarantines,
    });
  });

  it('an empty list of linked quarantines adds nothing to the result', async () => {
    build.mockResolvedValue({ dto: {}, facts: {}, end: null, quarantines: [] });
    await expect(writeGatewayEvent(deps, draft())).resolves.toEqual({
      status: 'applied',
      outcome: 'created',
      canonicalEventId: 'e-new',
    });
  });
});
