import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { ResidualBadge } from '@/features/ux-kit/residual-badge';
import type { CalendarPreference, DateDisplayOptions, DigitSystem } from '@/lib/dates';
import { dueFactsOf } from '../model/due-facts';
import { figureText } from '../model/period-grid-units';
import { periodRowLabel } from '../model/period-row-label';
import { OverdueBadge, SlaBadges } from '../sla/sla-badges';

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

/**
 * Due, at most two lines (UI review 9.2): the stage word when the Workflow badge does not already say it, the due time
 * and "⚠ Overdue" beside it; then the waiting, escalation and rejection badges. Only server verdicts. With nothing to
 * say it is a plain "—" on the row's baseline (9.10).
 */
export function DueCell({ row, dateOpts, withYear }: { row: PeriodSummaryView; dateOpts: DateDisplayOptions; withYear: boolean }) {
  const facts = dueFactsOf(row, dateOpts, withYear);
  if (!facts) return <span data-testid="cell-due">—</span>;
  const { sla, word, due } = facts;
  const lead = [word, due].filter(Boolean).join(' · ');
  return (
    <span data-testid="cell-due" data-stage={sla.stage} data-overdue={sla.overdue} className="inline-grid justify-items-start gap-0.5 text-xs">
      {(lead || sla.overdue) && (
        <span className="inline-flex items-center gap-1.5" data-testid="due-line">
          {lead && <span>{lead}</span>}
          {sla.overdue && <OverdueBadge />}
        </span>
      )}
      {facts.laterBadges && <SlaBadges sla={sla} omitOverdue />}
    </span>
  );
}
