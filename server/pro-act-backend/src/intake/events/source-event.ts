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

/** The source's version of the event: its end time and its own revision marker (PI frames: none). */
export interface SourceEventVersion {
  end: Date | null;
  sourceRevision: string | null;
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
