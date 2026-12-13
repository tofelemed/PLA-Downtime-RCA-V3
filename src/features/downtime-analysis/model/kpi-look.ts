import type { KpiCardProps, KpiIconTone } from '@/features/ux-kit/kpi-card';
import { EntityIcon } from '@/lib/icons';

/** A KPI card's icon tile: what the figure measures (never its verdict). */
export interface KpiLook {
  icon: KpiCardProps['icon'];
  tone: KpiIconTone;
}

/** Stop time (loss red for unplanned), counts neutral, availability as a rate, coding as the action (owner P01). */
const LOOKS: Readonly<Record<string, KpiLook>> = {
  downtime_total: { icon: EntityIcon.downtime, tone: 'danger' },
  stop_count: { icon: EntityIcon.stop, tone: 'neutral' },
  scheduled_availability: { icon: EntityIcon.oee, tone: 'info' },
  controllable_availability: { icon: EntityIcon.oee, tone: 'info' },
  coded_downtime_ratio: { icon: EntityIcon.code, tone: 'action' },
  downtime_planned: { icon: EntityIcon.plan, tone: 'neutral' },
  downtime_unplanned: { icon: EntityIcon.downtime, tone: 'danger' },
  downtime_external: { icon: EntityIcon.connection, tone: 'warning' },
  unknown_time: { icon: EntityIcon.event, tone: 'neutral' },
  microstop_time: { icon: EntityIcon.stop, tone: 'neutral' },
  downtime_in_schedule: { icon: EntityIcon.shiftCalendar, tone: 'neutral' },
  downtime_maintenance_overrun: { icon: EntityIcon.maintenance, tone: 'danger' },
  downtime_equivalent: { icon: EntityIcon.lossAnalysis, tone: 'warning' },
  carry_in_count: { icon: EntityIcon.event, tone: 'neutral' },
  mean_stop_duration: { icon: EntityIcon.downtimeTrends, tone: 'neutral' },
  onstream_factor: { icon: EntityIcon.plant, tone: 'info' },
  calendar_availability: { icon: EntityIcon.calendar, tone: 'info' },
  mtbf: { icon: EntityIcon.maintenance, tone: 'info' },
};

const FALLBACK: KpiLook = { icon: EntityIcon.downtime, tone: 'neutral' };

/** The icon tile of a downtime figure. */
export function kpiLookOf(metric: string): KpiLook {
  return LOOKS[metric] ?? FALLBACK;
}
