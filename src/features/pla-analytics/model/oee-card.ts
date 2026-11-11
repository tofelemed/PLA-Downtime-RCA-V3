import type { To } from 'react-router-dom';
import type { KpiAggregateView, OeeReportView, ReportGroupView } from '@/api/v2/types/reports';
import type { DigitSystem } from '@/lib/dates';
import { sharedUnavailableReason } from '../dashboard/kpi-unavailable';
import type { AnalyticsScope, OeePolicy } from './analytics-scope';
import { kpiText } from './display';
import { dispositionsLink, lossEventsLink } from './links';

/** The tiles' order on both cards (cleanup 24 Oct 2026). */
export const OEE_TILE_COMPONENTS = ['oee', 'availability', 'performance', 'quality'] as const;
export type OeeTileComponent = (typeof OEE_TILE_COMPONENTS)[number];

/** The server's metric of a tile: the reconciled policy reports `reconciled_<component>`. */
export const oeeMetricOf = (policy: OeePolicy, component: OeeTileComponent): string => (policy === 'reconciled' ? `reconciled_${component}` : component);

/** Where a tile leads: the rows behind it, as a flat "<label> ↗" link. */
export interface TileDrill {
  to: To;
  label: string;
}

/**
 * The tiles' drills (page 5 ruling 5, existing builders only): Availability and Performance to that component's loss
 * events, Quality to the periods' lot dispositions, for the same scope; OEE has no list of its own (the help says why).
 */
export function oeeTileDrills(scope: AnalyticsScope): Readonly<Record<OeeTileComponent, TileDrill | undefined>> {
  return {
    oee: undefined,
    availability: { to: lossEventsLink(scope, { eventOee: 'availability' }), label: 'Loss events' },
    performance: { to: lossEventsLink(scope, { eventOee: 'performance' }), label: 'Loss events' },
    quality: { to: dispositionsLink(scope), label: 'Dispositions' },
  };
}

/** A unit row opens that unit's loss events (page 5 ruling 6, the loss tree's unit target); a row without a key, nothing. */
export function oeeUnitLink(scope: AnalyticsScope): (key: string | null) => To | null {
  return (key) => (key ? lossEventsLink(scope, { unitIds: [key] }) : null);
}

/** The one row of a one-unit scope, which repeats the tiles (page 5 ruling 8); null with no row or several. */
export function singleRow(report: OeeReportView | undefined): ReportGroupView | null {
  return report?.groups.length === 1 ? report.groups[0] : null;
}

/** "Not available: <reason>." once under the tiles when every tile shares that reason (page 5 ruling 7); null otherwise. */
export function sharedReasonLine(views: ReadonlyArray<KpiAggregateView | undefined>, digits?: DigitSystem): string | null {
  return sharedUnavailableReason(views) === null ? null : `${kpiText(views[0], digits)}.`;
}
