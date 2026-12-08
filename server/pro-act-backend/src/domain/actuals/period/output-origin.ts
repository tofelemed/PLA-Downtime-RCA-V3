import type { SourceKind } from '../../events/event-classification';

/** The source authority an output event belongs to (5.10, I04): each output candidate reads only its own. */
export type OutputOrigin = 'pi' | 'mqtt' | 'manual';

/**
 * People-entered output (`source_kind = 'manual'`) is `manual`; output delivered by an MQTT connection is `mqtt`;
 * anything else (a PI Web API connection, or no connection for legacy `source` / `imported` rows) is `pi`.
 * `derived` rows are not output events of a candidate (unchanged).
 */
export function outputOrigin(row: {
  sourceKind: string | null;
  connectionSourceType: string | null;
}): OutputOrigin {
  if (row.sourceKind === 'manual') return 'manual';
  if (row.connectionSourceType === 'mqtt') return 'mqtt';
  return 'pi';
}

/** The event's stored origin; an event read without one (older fixtures) falls back to its source kind. */
export function originOf(event: {
  origin?: OutputOrigin | null;
  sourceKind?: SourceKind | null;
}): OutputOrigin {
  return (
    event.origin ??
    outputOrigin({
      sourceKind: event.sourceKind ?? null,
      connectionSourceType: null,
    })
  );
}
