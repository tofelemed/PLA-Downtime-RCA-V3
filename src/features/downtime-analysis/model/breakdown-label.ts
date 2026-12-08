import type { DowntimeGroupView, StarvationAtOriginView, StarvationOriginView } from '@/api/v2/types/reports';
import { withAnalysisContext, type AnalysisContext } from '@/features/analysis-navigation/analysis-context';
import type { DowntimeFilters } from './downtime-filters';

/** D-P7-9 (7.7d): the name of derived starvation — time this unit stood because an upstream unit stopped (flow map). */
export const STARVED_BY_UPSTREAM = 'Starved by upstream (derived)';

/** "Starved by upstream (derived) — POLY1", with "· Ongoing" while the upstream stop is still open. */
export function originLabel(origin: StarvationOriginView): string {
  return `${ORIGIN_PREFIX}${origin.unitCode}${origin.ongoing ? ONGOING_SUFFIX : ''}`;
}

const ORIGIN_PREFIX = `${STARVED_BY_UPSTREAM} — `;
const ONGOING_SUFFIX = ' · Ongoing';

/** Pareto axis tick of an origin row's label: "Starved: POLY1" (the full label stays in the tooltip and the table); null for any other label. */
export function originTick(label: string): string | null {
  if (!label.startsWith(ORIGIN_PREFIX)) return null;
  const unit = label.slice(ORIGIN_PREFIX.length);
  return `Starved: ${unit.endsWith(ONGOING_SUFFIX) ? unit.slice(0, -ONGOING_SUFFIX.length) : unit}`;
}

/**
 * Name of a downtime breakdown group: the derived starvation row by its origin unit, never "Not coded"; a null key
 * without an origin is "Not coded"; else the library name of the key, then the server label.
 */
export function breakdownLabel(group: Pick<DowntimeGroupView, 'key' | 'label' | 'origin'>, names: ReadonlyMap<string, string>): string {
  if (group.origin) return originLabel(group.origin);
  if (group.key === null) return 'Not coded';
  return names.get(group.key) ?? group.label ?? 'Unknown reason';
}

/** Event Hub: the origin unit's stops over the page's window (the derived row's drill; not this unit's stops). */
export function originStopsHref(filters: DowntimeFilters, origin: StarvationOriginView): string {
  const window: AnalysisContext = filters.relativeWindow
    ? { relativeWindow: filters.relativeWindow }
    : { from: filters.from, to: filters.to, windowLabel: filters.windowLabel };
  return withAnalysisContext('/events?kinds=downtime', { ...window, unitIds: [origin.unitId] });
}

/** Why the origin's stops can show more time than the row (downtime-sme D2: first-out). */
export function originDrillNote(origin: StarvationOriginView): string {
  return `${origin.unitCode}'s stop durations can exceed the seconds charged here: first-out charges only what no earlier cause took`;
}

/** OD9: the summary line of starvation counted at an origin unit in the scope (kept out of the total). */
export function countedAtOriginText(row: StarvationAtOriginView): string {
  return `${STARVED_BY_UPSTREAM} — counted at ${row.originUnitCode}`;
}
