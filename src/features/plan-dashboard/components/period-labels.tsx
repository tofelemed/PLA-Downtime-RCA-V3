import { usePeriodSla } from '@/api/v2/queries/period-sla';
import type { PeriodSlaView } from '@/api/v2/types/period-sla';
import type { RevisionSelector } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useUserNames } from '@/features/ux-kit/labels';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { formatShortDateRange, formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { usePeriodRegime } from '../hooks/use-period-regime';
import { usePeriodSummary } from '../hooks/use-period-summary';
import { planDateBounds } from '../model/period-grid-params';
import { isOutsidePlan } from '../model/period-options';
import { planWindowText } from '../model/plan-facts';
import { declaredTargetText, liveTargetText } from '../model/period-labels';
import type { PeriodFacts } from '../model/period-facts';
import type { PeriodPlan } from '../model/period-plan';
import { SlaBadges } from '../sla/sla-badges';
import { ResidualStateBadge } from './residual-state-badge';
import { RevisionBadge } from './revision-badge';
import { DayStateLabel } from './day-state-label';

export interface PeriodLabelsProps {
  view: ReconciliationView;
  unitName: string;
  /** the plan the period is opened under; null for a period without a plan (its target is the OT feed's) */
  plan: PeriodPlan | null;
  run: PeriodFacts['run'];
  shown: RevisionSelector;
  timezone: string;
}

type Pref = ReturnType<typeof useCalendarPreference>;

const plain = (text: string, title?: string, testId?: string) => (
  <StatusBadge tone="neutral" title={title} data-testid={testId}>
    {text}
  </StatusBadge>
);

/** The stage's due time: "Overdue · submit by 11 Nov 18:00" (warning) or "Approve by …"; nothing once done or before the day ends. */
function DueLabel({ sla, timezone, pref }: { sla: PeriodSlaView; timezone: string; pref: Pref }) {
  if (sla.stage !== 'preparation' && sla.stage !== 'review') return null;
  const verb = sla.stage === 'preparation' ? 'submit by' : 'approve by';
  const at = formatShortDateTime(sla.stage === 'preparation' ? sla.submitDueAt : sla.approveDueAt, { timeZone: timezone, ...pref });
  const tone = sla.overdue ? 'warning' : 'neutral';
  return (
    <StatusBadge tone={tone} icon={sla.overdue ? toneIcon('warning') : undefined} data-testid="period-due">
      {sla.overdue ? `Overdue · ${verb} ${at}` : `${verb.charAt(0).toUpperCase()}${verb.slice(1)} ${at}`}
    </StatusBadge>
  );
}

/** The deadline labels of the current revision: due, then waiting, escalation and repeated rejection (server verdicts). */
function DeadlineLabels({ periodId, timezone }: { periodId: string; timezone: string }) {
  const pref = useCalendarPreference();
  const sla = usePeriodSla(periodId).data?.sla;
  if (!sla) return null;
  return (
    <>
      <DueLabel sla={sla} timezone={timezone} pref={pref} />
      <SlaBadges sla={sla} omitOverdue />
    </>
  );
}

/** The plan and its version; a period outside the plan's window says so once, with the plan's dates (owner 10.10). */
function PlanLabel({ view, plan, timezone }: { view: ReconciliationView; plan: PeriodPlan; timezone: string }) {
  const pref = useCalendarPreference();
  const bounds = isOutsidePlan(view, plan) ? planDateBounds(plan, timezone) : null;
  return (
    <>
      {plain(`Plan ${plan.name} · version ${plan.version}`, undefined, 'period-plan-label')}
      {bounds && (
        <StatusBadge tone="warning" icon={toneIcon('warning')} data-testid="period-outside-plan">
          {`Outside the plan’s window (${formatShortDateRange(bounds.min, bounds.max, pref)})`}
        </StatusBadge>
      )}
    </>
  );
}

/** Where the target comes from: the plan, or the OT feed's figure with its time on hover and a "!" when OT declared another since. */
function TargetLabel({ view, plan, timezone }: Pick<PeriodLabelsProps, 'view' | 'plan' | 'timezone'>) {
  const pref = useCalendarPreference();
  const { decimal } = useNumberFormat();
  if (plan) return <PlanLabel view={view} plan={plan} timezone={timezone} />;
  const target = view.declaredTarget ?? null;
  const text = declaredTargetText(target, decimal);
  const at = target?.sourceTime ? formatShortDateTime(target.sourceTime, { timeZone: timezone, ...pref }) : null;
  const live = target?.live ? liveTargetText(target.live, decimal) : null;
  return (
    <span className="inline-flex items-center gap-1.5">
      {plain(text, at ? `No production plan: target declared by OT on ${at}` : 'No production plan', 'period-target-label')}
      {live && <WarnGlyph text={live} testId="period-target-live" />}
    </span>
  );
}

/** "Calculated 8 Dec 21:09" with the period's window on hover; "Not calculated" without a run. */
function CalculatedLabel({ view, run, timezone }: Pick<PeriodLabelsProps, 'view' | 'run' | 'timezone'>) {
  const pref = useCalendarPreference();
  const window = planWindowText(view.utcStart, view.utcEnd, timezone, pref);
  if (!run) return plain('Not calculated', window, 'period-calculated');
  return plain(`Calculated ${formatShortDateTime(run.completedAt ?? run.startedAt, { timeZone: timezone, ...pref })}`, window, 'period-calculated');
}

/** Who submitted the revision under review, once (the approver's separation of duties reads it). */
function SubmittedLabel({ view }: { view: ReconciliationView }) {
  const by = view.revision.lifecycle === 'in_review' ? view.revision.submittedBy : null;
  const users = useUserNames(by ? [by] : []);
  return by ? plain(`Submitted by ${users.nameOf(by)}`, undefined, 'period-submitted-by') : null;
}

/**
 * One row of labels under the title (owner P02): unit · grain · basis · revision and state · Unaccounted state · due,
 * waiting and escalation · the day's state on a whole-day period · plan or OT target · calculated (window on hover).
 * It replaces the facts line, the no-plan note, the band's unit and the workflow strip: each fact once.
 */
export function PeriodLabels({ view, unitName, plan, run, shown, timezone }: PeriodLabelsProps) {
  const { isDay, isDeclared } = usePeriodRegime(view);
  const { residualState } = usePeriodSummary(view, shown);
  const inForce = view.publishedRevision !== null && view.publishedRevision !== view.revision.revision ? view.publishedRevision : null;
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid="period-labels">
      {plain(unitName, undefined, 'period-unit')}
      {plain(isDay ? 'Day' : 'Shift', undefined, 'period-grain')}
      {plain(isDeclared ? 'Declared' : 'Computed', undefined, 'period-basis')}
      <RevisionBadge revision={view.revision} testId="period-revision" />
      {inForce !== null && plain(`Approved revision ${inForce} in force`, undefined, 'period-in-force')}
      <SubmittedLabel view={view} />
      <ResidualStateBadge state={residualState} />
      {shown === 'current' && <DeadlineLabels periodId={view.periodId} timezone={timezone} />}
      {isDay && <DayStateLabel periodId={view.periodId} />}
      <TargetLabel view={view} plan={plan} timezone={timezone} />
      <CalculatedLabel view={view} run={run} timezone={timezone} />
    </div>
  );
}
