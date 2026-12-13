import type { KpiAggregateView, ReliabilityRowView } from '@/api/v2/types/reports';
import { unavailableReason } from '@/features/pla-analytics/dashboard/kpi-unavailable';
import type { KpiCardProps, KpiIconTone } from '@/features/ux-kit/kpi-card';
import { EntityIcon } from '@/lib/icons';
import { REPAIR_COLUMNS } from './kpi-display';

/** One KPI card of a unit's reliability: what it measures, its server value (seconds or a count) and its hover line. */
export interface ReliabilityFigure {
  id: 'mtbf' | 'failures' | 'exposure' | 'mttr' | 'restore';
  label: string;
  kind: 'duration' | 'count';
  /** the server's value as sent (formatted only), null for "—" */
  value: string | null;
  icon: KpiCardProps['icon'];
  tone: KpiIconTone;
  caption: string;
}

const [MTTR_COLUMN, RESTORE_COLUMN] = REPAIR_COLUMNS;

/** The hover line: for a "—" the server's reason first, then the meaning. */
function captionOf(meaning: string, value: string | null, view: KpiAggregateView): string {
  return value === null ? `Not available: ${unavailableReason(view) ?? 'no data'}. ${meaning}` : meaning;
}

function fromView(view: KpiAggregateView, base: Omit<ReliabilityFigure, 'value' | 'caption' | 'kind'>, meaning: string): ReliabilityFigure {
  return { ...base, kind: 'duration', value: view.value, caption: captionOf(meaning, view.value, view) };
}

/**
 * The five figures of one unit's row (owner 13 Dec 2026, page 17): MTBF, its failures and exposure, then both repair
 * means side by side under their full names (downtime-sme invariants 7–8). Values are the server's; a missing MTBF says
 * "No failures in the window" on hover while Failures reads 0 and Exposure its run time beside it.
 */
export function reliabilityFigures(row: ReliabilityRowView, definition: string | undefined): ReliabilityFigure[] {
  const failures = definition ? definition.replace(/\.$/, '') : 'Confirmed functional failures starting in the window';
  return [
    fromView(row.mtbf, { id: 'mtbf', label: 'MTBF', icon: EntityIcon.maintenance, tone: 'info' }, 'Mean time between failures: Exposure ÷ Failures'),
    {
      id: 'failures', label: 'Failures', kind: 'count', value: row.failures, icon: EntityIcon.badActor, tone: 'danger',
      caption: captionOf(`${failures}; repeat stops of one incident count once`, row.failures, row.mtbf),
    },
    {
      id: 'exposure', label: 'Exposure', kind: 'duration', value: row.exposureSeconds, icon: EntityIcon.plant, tone: 'info',
      caption: captionOf('The unit’s run time in the window: the operating time MTBF is measured over', row.exposureSeconds, row.mtbf),
    },
    fromView(row.mttr, { id: 'mttr', label: MTTR_COLUMN.title, icon: EntityIcon.workOrder, tone: 'neutral' }, 'Diagnosis, repair and test time from work orders, per failure restored in the window'),
    fromView(row.meanDowntimeToRestore, { id: 'restore', label: RESTORE_COLUMN.title, icon: EntityIcon.downtime, tone: 'danger' }, 'Outage from failure to production resumed, per failure restored in the window'),
  ];
}
