import { StreamedOutputEvent } from '../domain/actuals/period/output-attribution';
import { outputOrigin } from '../domain/actuals/period/output-origin';
import { SourceKind } from '../domain/events/event-classification';

/** The output event columns both output queries read (`e` = production_events, `c` = its connection). */
export const OUTPUT_EVENT_COLUMNS = `e."id", e."canonical_id", e."current_source_revision", e."row_version", e."start_time",
       e."end_time", e."quantity"::text AS "quantity", e."defective_quantity"::text AS "rejects", e."quantity_uom",
       e."stream_code", e."lot_code", e."source_kind"::text AS "source_kind", c."source_type"::text AS "connection_source_type"`;

/** The connection that delivered an output event (none for people-entered or older rows). */
export const OUTPUT_EVENT_CONNECTION_JOIN = `LEFT JOIN "integration_connections" c ON c."id" = e."source_connection_id"`;

/**
 * Production output events overlapping the period ($3, $4) of a unit; `source_kind` and the delivering
 * connection's type give the source authority each event belongs to (5.10, I04: `pi`, `mqtt`, `manual`).
 */
export const OUTPUT_EVENTS_SQL = `SELECT ${OUTPUT_EVENT_COLUMNS}
  FROM "production_events" e
  ${OUTPUT_EVENT_CONNECTION_JOIN}
 WHERE e."tenant_id" = $1 AND e."unit_id" = $2 AND e."physical_type" = 'production_output'
   AND e."physical_state" IN ('open', 'closed')
   AND tstzrange(e."start_time", e."end_time", '[)') && tstzrange($3, $4, '[)')
 ORDER BY e."start_time", e."id"`;

/** An output event row (SME E6: with the stream and lot it names; 3.9: with its source kind; 5.10: its origin). */
export function toOutputEvent(
  row: Record<string, unknown>,
): StreamedOutputEvent {
  return {
    identity: (row.canonical_id as string | null) ?? (row.id as string),
    revision: row.row_version as number,
    start: new Date(row.start_time as string),
    end: row.end_time ? new Date(row.end_time as string) : null,
    quantity: (row.quantity as string | null) ?? null,
    rejects: (row.rejects as string | null) ?? null,
    uom: (row.quantity_uom as string | null) ?? null,
    streamId: (row.stream_code as string | null) ?? null,
    lotCode: (row.lot_code as string | null) ?? null,
    sourceKind: (row.source_kind as SourceKind | null | undefined) ?? null,
    origin: outputOrigin({
      sourceKind: (row.source_kind as string | null | undefined) ?? null,
      connectionSourceType:
        (row.connection_source_type as string | null | undefined) ?? null,
    }),
  };
}
