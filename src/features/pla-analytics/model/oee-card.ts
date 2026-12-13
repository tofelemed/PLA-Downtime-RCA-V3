import type { To } from 'react-router-dom';
import type { KpiAggregateView, OeeReportView, ReportGroupView } from '@/api/v2/types/reports';
import type { DigitSystem } from '@/lib/dates';
import { sharedUnavailableReason } from '../dashboard/kpi-unavailable';
import type { AnalyticsScope, OeePolicy } from './analytics-scope';
import { kpiText } from './display';
import { dispositionsLink, lossEventsLink, oeeTrendLink } from './links';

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
 * The KPI cards' drills (page 5 ruling 5; owner 13 Dec 2026: every card clickable): Availability and Performance to that
 * component's loss events, Quality to the periods' lot dispositions, OEE to its trend on the same policy, same scope.
 */
export function oeeTileDrills(scope: AnalyticsScope, policy: OeePolicy): Readonly<Record<OeeTileComponent, TileDrill>> {
  return {
    oee: { to: oeeTrendLink(scope, policy), label: 'Trends' },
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

/** Each KPI card's meaning, its hover line (owner 12 Dec 2026: no text on the card); words, not the "?"'s formulas. */
const MEANING: Readonly<Record<OeePolicy, Readonly<Record<OeeTileComponent, string>>>> = {
  operational: {
    oee: 'Good output at the sustained rate, as time, over scheduled time',
    availability: 'Run time over scheduled time; planned, unplanned and external stops in the schedule count against it',
    performance: 'Output at the sustained rate over run time; micro-stops and slowdowns lower it',
    quality: 'Good output over total output',
  },
  reconciled: {
    oee: 'Good output over capacity, from the capacity ledger',
    availability: 'Capacity less the availability losses (stops), over capacity',
    performance: 'What remains after the performance losses, over what remains after the availability losses',
    quality: 'Good output over good output plus the quality losses',
  },
};

/** A KPI card's hover: why the figure is missing (unless the card's "!" says it once for all four), then its meaning. */
export function oeeKpiCaption(policy: OeePolicy, component: OeeTileComponent, missing: string | null): string {
  return missing ? `${missing} · ${MEANING[policy][component]}` : MEANING[policy][component];
}
