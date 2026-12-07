import {
  EventFacts,
  FactRecord,
} from '../../../../../production-event/revisions/event-facts';
import { CanonicalEnvelope } from '../../../../envelope/canonical-envelope';
import type { EventIngestService } from '../../../../events/event-ingest.service';
import { decideEventRevision } from '../../../../events/event-revision-guard';
import {
  SourceEventContext,
  SourceEventRef,
  SourceIdentity,
} from '../../../../events/source-event';
import {
  LinkedQuarantine,
  NormalizationResult,
} from '../../../../normalization/normalization-handler';
import {
  GatewayMessageTypeName,
  GatewayPiSource,
} from '../message-types/message-type';
import type {
  GatewayCodeResolver,
  GatewayCodeScope,
} from '../codes/gateway-code-resolver.service';
import { GATEWAY_MESSAGE_TYPES } from '../message-types/registry';

/** What the gateway event handlers need: the event-ingest path and the connection's code look-ups. */
export interface GatewayEventDeps {
  events: EventIngestService;
  codes: Pick<GatewayCodeResolver, 'scopeOf' | 'unit'>;
}

/** One event write of a handler: the event fields, the source facts and the end (null = open). */
export interface GatewayEventWrite {
  dto: Record<string, unknown>;
  facts: EventFacts;
  end: Date | null;
  /** e.g. an unknown reason code: the event is stored uncoded and the code parked (`unknown_code`) */
  quarantines?: LinkedQuarantine[];
}

/** The unit a message's event is written on, with the message's code scope (aliases read once). */
export interface GatewayEventTarget {
  unitId: string;
  scope: GatewayCodeScope;
}

/** A decoded PLA or downtime message on its way to the event it names. */
export interface GatewayEventDraft {
  envelope: CanonicalEnvelope;
  unitCode: string;
  revision: number;
  /** status `CANCELLED`: the plant withdrew the event */
  cancelled: boolean;
  /** the event write, once the unit is known */
  build(target: GatewayEventTarget): Promise<GatewayEventWrite>;
}

/** `production_events.source` of every MQTT event (as the legacy MQTT handlers write it). */
const MQTT_SOURCE_SYSTEM = 'MQTT';
const CANCELLED_REASON = 'Cancelled by the plant (gateway)';

/** True for an MQTT envelope the gateway decoder built for `type` (3.3a sets `sourceControls.mqtt.messageType`). */
export function isGatewayEnvelope(
  envelope: CanonicalEnvelope,
  type: GatewayMessageTypeName,
): boolean {
  return (
    envelope.sourceType === 'mqtt' &&
    envelope.sourceControls?.mqtt?.messageType === type
  );
}

/** The typed message, read again from the raw payload the decoder validated (`provenance.rawPayload`). */
export function gatewayMessageOf<T>(
  envelope: CanonicalEnvelope,
  type: GatewayMessageTypeName,
): T {
  const raw = envelope.provenance.rawPayload;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(
      `envelope ${envelope.messageId} carries no gateway message`,
    );
  }
  return GATEWAY_MESSAGE_TYPES[type].parse(raw as Record<string, unknown>) as T;
}

/** The columns every gateway event carries: tenant, `pla:` / `downtime:` id, source MQTT, the unit. */
export function gatewayEventColumns(
  envelope: CanonicalEnvelope,
  unitId: string,
): Record<string, unknown> {
  return {
    tenantId: envelope.tenantId,
    eventId: envelope.sourceObjectId,
    source: MQTT_SOURCE_SYSTEM,
    unitId,
  };
}

/** `pi_source` as a source fact (06 §5): stored as sent; the points joined by `; ` (never part of a PI point name). */
export function piSourceFact(pi: GatewayPiSource | null): FactRecord | null {
  if (!pi) return null;
  return {
    dataArchive: pi.dataArchive,
    afServer: pi.afServer,
    afDatabase: pi.afDatabase,
    elementPath: pi.elementPath,
    eventFrameTemplate: pi.eventFrameTemplate,
    eventFrameId: pi.eventFrameId,
    points: pi.points.length > 0 ? pi.points.join('; ') : null,
  };
}

/**
 * The flow both event handlers share (06 §4.3): unit by code after the connection's alias (unknown → quarantine
 * `unknown_unit`; bind a `unit` alias, then replay) → the revision
 * guard against the identity stored on the event → no change for a duplicate or a lower revision, `order_conflict`
 * for the same revision with other content or for a higher revision of a cancelled event (it stays retracted) →
 * retract on `CANCELLED` → else create or source-revise the event with the message's identity.
 */
export async function writeGatewayEvent(
  deps: GatewayEventDeps,
  draft: GatewayEventDraft,
): Promise<NormalizationResult> {
  const { envelope } = draft;
  const scope = await deps.codes.scopeOf(envelope);
  const unit = await deps.codes.unit(scope, draft.unitCode);
  if (unit.status === 'unknown') return unknownUnit(draft.unitCode);
  const context = sourceContextOf(envelope);
  const identity = identityOf(envelope, draft.revision);
  const stored = await deps.events.findSourceEvent(
    context,
    envelope.sourceObjectId,
  );
  const decision = decideEventRevision(stored, identity, draft.cancelled);
  if (decision === 'duplicate' || decision === 'out_of_order') {
    return applied(decision, stored?.id ?? null);
  }
  if (decision === 'conflict') return orderConflict(draft.revision);
  if (decision === 'after_cancel') {
    return stored?.retractedBy === 'person'
      ? afterRetraction(draft.revision)
      : afterCancel(draft.revision, stored?.sourceEventRevision ?? null);
  }
  if (draft.cancelled) return cancelEvent(deps.events, stored, identity);
  const write = await draft.build({ unitId: unit.id, scope });
  const result = await deps.events.storeEvent(context, write.dto, write.facts, {
    end: write.end,
    sourceRevision: String(draft.revision),
    identity,
  });
  return {
    ...applied(result.outcome, result.eventId),
    ...(write.quarantines?.length ? { quarantines: write.quarantines } : {}),
  };
}

/** `CANCELLED`: retract, then record the identity, so a late lower revision stays `out_of_order` after pruning. */
async function cancelEvent(
  events: EventIngestService,
  stored: SourceEventRef | null,
  identity: SourceIdentity,
): Promise<NormalizationResult> {
  if (!stored) return applied('cancelled_unknown', null);
  await events.retractEvent(
    stored.id,
    CANCELLED_REASON,
    String(identity.revision),
  );
  await events.markSourceIdentity(stored.id, identity);
  return applied('retracted', stored.id);
}

function sourceContextOf(envelope: CanonicalEnvelope): SourceEventContext {
  return {
    tenantId: envelope.tenantId,
    sourceSystem: MQTT_SOURCE_SYSTEM,
    connectionId: envelope.connectionId,
  };
}

/** The decoder always sets `contentHash` (3.3a): an envelope without one is a defect, never an empty identity. */
function identityOf(
  envelope: CanonicalEnvelope,
  revision: number,
): SourceIdentity {
  const contentHash = envelope.sourceControls?.mqtt?.contentHash;
  if (typeof contentHash !== 'string' || contentHash === '') {
    throw new Error(
      `envelope ${envelope.messageId} carries no gateway content hash (sourceControls.mqtt.contentHash)`,
    );
  }
  return { connectionId: envelope.connectionId, revision, contentHash };
}

function applied(
  outcome: string,
  canonicalEventId: string | null,
): NormalizationResult {
  return { status: 'applied', outcome, canonicalEventId };
}

/** A unit code the plant does not have (06 §4.1): quarantined, replayable once the code is bound. */
export function unknownUnit(code: string): NormalizationResult {
  return {
    status: 'quarantined',
    outcome: 'unmapped',
    errorCode: 'unknown_unit',
    detail: {
      reason: `No unit with code "${code}" in this plant; bind the code to a unit (a unit alias of the connection), then replay`,
      field: 'unit_code',
      delivered: code,
    },
  };
}

/** The same `event_revision` with other content (06 §4.1): quarantined, the stored version kept, as intake's conflict. */
function orderConflict(revision: number): NormalizationResult {
  return {
    status: 'quarantined',
    outcome: 'conflict',
    errorCode: 'order_conflict',
    detail: {
      reason:
        'Different content under the event_revision already applied; the stored version was kept',
      sourceRevision: String(revision),
    },
  };
}

/** A higher revision after CANCELLED (controller ruling, P3 3.5): the event stays retracted, the plant is told. */
function afterCancel(
  revision: number,
  cancelledAt: number | null,
): NormalizationResult {
  const cancelled = String(cancelledAt ?? '?');
  return {
    status: 'quarantined',
    outcome: 'after_cancel',
    errorCode: 'order_conflict',
    detail: {
      reason: `Revision ${revision} arrived after the event was cancelled at revision ${cancelled}; the event stays retracted`,
      sourceRevision: String(revision),
      cancelledRevision: cancelled,
    },
  };
}

/** A higher revision after a person retracted the event: it stays retracted; no source revision cancelled it. */
function afterRetraction(revision: number): NormalizationResult {
  return {
    status: 'quarantined',
    outcome: 'after_retraction',
    errorCode: 'order_conflict',
    detail: {
      reason: `Revision ${revision} arrived after a person retracted the event in Traverse Forge; the event stays retracted`,
      sourceRevision: String(revision),
    },
  };
}
