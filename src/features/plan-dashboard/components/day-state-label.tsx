import { useProductionDay } from '@/api/v2/queries/production-days';
import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import { DAY_STATE_LABELS, DAY_STATE_TONES, labelOf } from '@/features/ux-kit/labels';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';

/** The production day of a period: its unit and operational date from the period record, then the server's day. */
export function usePeriodDay(periodId: string) {
  const period = useProductionPeriod(periodId).data?.data;
  const query = useProductionDay(period?.unitId ?? null, period?.localDate ?? null);
  return { period, query, day: query.data };
}

/**
 * The day's certification state as a label (owner P02 D10): on a whole-day period the day is the period, so its state
 * sits in the label row and its Certify in the header. Who decided it shows when it was self-decided.
 */
export function DayStateLabel({ periodId }: { periodId: string }) {
  const { day } = usePeriodDay(periodId);
  if (!day) return null;
  const tone = toneOf(DAY_STATE_TONES, day.state);
  return (
    <span className="inline-flex items-center gap-1">
      <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="day-state">
        Day {labelOf(DAY_STATE_LABELS, day.state).toLowerCase()}
      </StatusBadge>
      <SelfDecisionBadge selfDecided={day.certification?.selfDecided} kind="decided" />
    </span>
  );
}
