import { StreamedOutputEvent } from '../domain/actuals/period/output-attribution';
import { SourceKind } from '../domain/events/event-classification';

/**
 * Production output events overlapping the period ($3, $4) of a unit; `source_kind` tells people-entered
 * output (`manual`, the manual candidate, 3.9 I06) from feed output.
 */
export const OUTPUT_EVENTS_SQL = `SELECT "id", "canonical_id", "current_source_revision", "row_version", "start_time", "end_time",
       "quantity"::text AS "quantity", "defective_quantity"::text AS "rejects", "quantity_uom", "stream_code", "lot_code",
       "source_kind"::text AS "source_kind"
  FROM "production_events"
 WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "physical_type" = 'production_output'
   AND "physical_state" IN ('open', 'closed')
   AND tstzrange("start_time", "end_time", '[)') && tstzrange($3, $4, '[)')
 ORDER BY "start_time", "id"`;

/** An output event row (SME E6: with the stream and lot it names; 3.9: with its source kind). */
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
  };
}
