import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { ResidualBadge } from '@/features/ux-kit/residual-badge';
import { formatShortDateTime, type CalendarPreference, type DateDisplayOptions, type DigitSystem } from '@/lib/dates';
import { figureText } from '../model/period-grid-units';
import { periodRowLabel } from '../model/period-row-label';
import { SLA_STAGE_LABELS } from '../model/sla-labels';
import { SlaBadges } from '../sla/sla-badges';

interface PeriodCellProps {
  row: PeriodSummaryView;
  timezone: string;
  pref: CalendarPreference;
  /** the row's own grain and whether the plan window crosses a year */
  label: { isDay: boolean; withYear: boolean };
}

/** The period's date and its shift name ("17 Oct · A", start time below), or "Day" for a period spanning the operational day. */
export function PeriodCell({ row, timezone, pref, label }: PeriodCellProps) {
  const residualState = row.plan?.residualState ?? 'not_computable';
  return (
    <span data-testid="period-row" data-period-id={row.periodId} data-residual-state={residualState} data-workflow={row.workflowState} data-grain={label.isDay ? 'day' : 'shift'}>
      {periodRowLabel(row, label.isDay, pref, label.withYear)}
      {!label.isDay && (
        <span className="block text-xs text-muted-foreground">
          <PlantTime iso={row.utcStart} tz={timezone} stacked withZone={false} />
        </span>
      )}
    </span>
  );
}

/** The signed Unaccounted figure and its state badge (page 9 ruling 12): the badge carries the tone, the figure stays neutral. */
export function ResidualCell({ row, uom, digits }: { row: PeriodSummaryView; uom: string | null | undefined; digits: DigitSystem }) {
  return (
    <span data-testid="cell-residual" className="inline-grid justify-items-end gap-0.5">
      {figureText(row.plan?.residual, uom, digits)}
      <ResidualBadge state={row.plan?.residualState ?? 'not_computable'} />
    </span>
  );
}

type Sla = NonNullable<PeriodSummaryView['sla']>;

const hasBadges = (sla: Sla) => sla.overdue || sla.onHold || sla.escalationLevel > 0 || sla.rejectionEscalated;

/** The stage word unless another element says it: the Workflow badge for "done", the Waiting badge while on hold (ruling 14). */
const stageWord = (sla: Sla) => (sla.stage === 'done' || sla.onHold ? null : SLA_STAGE_LABELS[sla.stage]);

/** Due time of the current stage with the server's overdue / waiting / escalation verdicts (SME R3 / R6), each fact once. */
export function DueCell({ row, dateOpts, withYear }: { row: PeriodSummaryView; dateOpts: DateDisplayOptions; withYear: boolean }) {
  const sla = row.sla;
  if (!sla) return <span>—</span>;
  const word = stageWord(sla);
  const due = sla.dueAt && sla.stage !== 'waiting_for_data' ? formatShortDateTime(sla.dueAt, dateOpts, withYear) : null;
  return (
    <span data-testid="cell-due" data-stage={sla.stage} data-overdue={sla.overdue} className="inline-grid justify-items-start gap-0.5 text-xs">
      {word && <span>{word}</span>}
      {due && <span>{due}</span>}
      <SlaBadges sla={sla} />
      {!word && !due && !hasBadges(sla) && <span>—</span>}
    </span>
  );
}
