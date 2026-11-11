import type { To } from 'react-router-dom';
import type { AnalyticsScope } from './analytics-scope';
import { OEE_METRIC_LABELS } from './display';
import { waterfallBarLink } from './links';

/** One line or bar of a trend chart that leads to the records behind it. */
export interface SeriesDrill {
  key: string;
  label: string;
  to: To;
}

const RESIDUAL_LABELS: Readonly<Record<string, string>> = { unaccounted: 'Unaccounted', overAccounted: 'Over-accounted', overproduction: 'Overproduction' };

/** A series key as the waterfall names its bar: a reconciled part as its part, over-accounted in the server's spelling. */
const barKeyOf = (key: string) => (key === 'overAccounted' ? 'over_accounted' : key.replace(/^reconciled_/, ''));

/**
 * What is behind each line or bar of a trend chart (page 4 ruling 8), with the waterfall's targets: Availability and
 * Performance → their loss events, Quality → the periods' dispositions, Unaccounted and Over-accounted →
 * reconciliation. OEE and Overproduction have no list of their own and are left out.
 */
export function seriesDrills(scope: AnalyticsScope, keys: readonly string[]): SeriesDrill[] {
  return keys.flatMap((key) => {
    const bar = barKeyOf(key);
    const to = waterfallBarLink(scope, bar);
    return to ? [{ key, label: OEE_METRIC_LABELS[bar] ?? RESIDUAL_LABELS[key] ?? key, to }] : [];
  });
}
