import { SOURCE_COLUMN_FIELDS } from '../../production-event/revisions/event-facts';

/**
 * Who delivers a source event: the tenant, the connector (`production_events.source`) and the intake
 * connection, when the caller knows it. One object per pull or message: the active coding rules are
 * loaded once per context object, never per event.
 */
export interface SourceEventContext {
  tenantId: string;
  organizationId?: string;
  sourceSystem: 'PI' | 'MQTT';
  connectionId: string | null;
}

/**
 * What the gateway says one delivered version of an event is (P3-2, 06 §4.3): its connection, its `event_revision`
 * and the hash of its content (every field except `published_at`). Stored on the event, so ordering and conflict
 * detection survive the 30-day pruning of raw rows and source objects.
 */
export type SourceIdentity = {
  connectionId: string;
  revision: number;
  contentHash: string;
};

/** A stored source event as the revision guard reads it (`source_event_revision`, `source_content_hash`, `retracted_at`). */
export interface SourceEventRef {
  id: string;
  sourceEventRevision: number | null;
  sourceContentHash: string | null;
  /** the event is retracted (`retracted_at` set): a cancelled event stays so (CANCELLED is terminal); absent = no */
  retracted?: boolean;
  /**
   * who retracted it, from the latest retraction revision's actor: `source` (the connector, gateway `CANCELLED`) or
   * `person` (a user or the system in Traverse Forge); absent when the event is not retracted
   */
  retractedBy?: RetractedBy;
}

/** Who withdrew a retracted event: the source (`CANCELLED`) or someone in Traverse Forge. */
export type RetractedBy = 'source' | 'person';

/**
 * The source's version of the event: its end time, its own revision marker (PI frames: none) and, for a gateway
 * message, its identity (PI and legacy callers pass null).
 */
export interface SourceEventVersion {
  end: Date | null;
  sourceRevision: string | null;
  identity: SourceIdentity | null;
}

/** The production date and canonical shift a declared gateway loss states (4.1, I10); shift null = a day loss. */
export interface DeclaredDay {
  productionDate: string;
  shiftName: string | null;
}

/** What storing a source event did: a new event, a source revision, or a duplicate delivery. */
export interface StoredSourceEvent {
  outcome: 'created' | 'updated' | 'unchanged';
  eventId: string;
}

/** The column-backed source fields of a source event DTO (open frames deliver no end time: it stays open). */
export function sourceColumnsOf(
  dto: Record<string, unknown>,
): Record<string, unknown> {
  const facts: Record<string, unknown> = {};
  for (const field of SOURCE_COLUMN_FIELDS) {
    facts[field] = dto[field];
  }
  return facts;
}
