import { Link } from 'react-router-dom';
import { usePeriodSla } from '@/api/v2/queries/period-sla';
import type { GridWorkflowState, RevisionSelector } from '@/api/v2/types/period-overview';
import type { ReconciliationView, ToleranceView } from '@/api/v2/types/reconciliation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { statementDayHref } from '@/features/pla-analytics/model/statement-day';
import { CLOSE_STATE_LABELS } from '@/features/month-close/model/close-labels';
import { DAY_STATE_LABELS, DAY_STATE_TONES, labelOf, useUserNames } from '@/features/ux-kit/labels';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { Quantity } from '@/features/ux-kit/quantity';
import { toneOf, type StatusTone } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { GateIssues, VerifyShiftButton } from '../coding/coding-gate-panel';
import { CertifyDayAction } from '../day/certify-day-action';
import { usePeriodSummary } from '../hooks/use-period-summary';
import { BLOCKING_RESIDUALS, RESIDUAL_LABELS, WORKFLOW_LABELS, approveGate, formatRatioPercent } from '../model/display';
import { HOLD_KIND_LABELS } from '../model/sla-labels';
import { RejectionFacts } from '../sla/sla-panel';
import { CloseCheckRow } from './close-check-row';
import { usePeriodDay } from './day-state-label';
import { ToleranceBadge } from './tolerance-badge';

interface RowProps {
  view: ReconciliationView;
}

/** "Loss coding" / "Stop coding": the server's gate verdict, the coded share against its target, the failed rules and Verify. */
export function CodingCheck({ view, declared }: RowProps & { declared: boolean }) {
  const { canVerifyStops } = useCapabilities();
  const { number, digits } = useNumberFormat();
  const gate = view.codingGate;
  if (!gate || gate.stops === 0) return null;
  const tone: StatusTone = gate.passes ? 'success' : gate.mode === 'block' ? 'danger' : 'warning';
  const v = gate.verification;
  return (
    <CloseCheckRow
      tone={tone}
      testId="close-check-coding"
      label={declared ? 'Loss coding' : 'Stop coding'}
      value={`${formatRatioPercent(gate.codedRatio, digits)} coded`}
      action={canVerifyStops ? <VerifyShiftButton view={view} gate={gate} declared={declared} /> : undefined}
    >
      <p>{`${number(gate.coded + gate.investigationPending)} of ${number(gate.stops)} coded (${formatRatioPercent(gate.target, digits)} to submit) · verified ${number(v.verified)}, waiting ${number(v.unverified)}`}</p>
      {!gate.passes && <GateIssues gate={gate} view={view} declared={declared} />}
    </CloseCheckRow>
  );
}

const toleranceWord = (tolerance: ToleranceView, text: (value: string) => string) => (tolerance.mode === 'zero' ? 'none' : tolerance.mode === 'percent' ? text(`${tolerance.value} %`) : text(String(tolerance.value)));

/** "Unaccounted within tolerance": the period summary's state (the grid's word), the statement's unaccounted and the tolerance. */
export function UnaccountedCheck({ view, shown, timezone }: RowProps & { shown: RevisionSelector; timezone: string }) {
  const { residualState } = usePeriodSummary(view, shown);
  const { text } = useNumberFormat();
  if (!view.baseRunId) return null;
  const tone: StatusTone = residualState === null ? 'neutral' : BLOCKING_RESIDUALS.has(residualState) ? 'danger' : residualState === 'balanced' || residualState === 'within_tolerance' ? 'success' : 'neutral';
  const unaccounted = view.statement?.unaccounted ?? view.slices[0]?.residual ?? null;
  const uom = view.statement?.uom ?? view.slices[0]?.uom ?? null;
  return (
    <CloseCheckRow
      tone={tone}
      testId="close-check-unaccounted"
      label={residualState && tone !== 'success' && tone !== 'danger' ? `Unaccounted: ${RESIDUAL_LABELS[residualState].toLowerCase()}` : 'Unaccounted within tolerance'}
      value={
        <>
          <Quantity value={unaccounted} uom={uom} /> · tolerance {toleranceWord(view.tolerance, text)}
        </>
      }
    >
      {view.tolerance.justification ? <ToleranceBadge tolerance={view.tolerance} timezone={timezone} /> : null}
    </CloseCheckRow>
  );
}

/** The deadline of the current stage, the open "waiting for data" hold and the last return of a draft (server verdicts). */
export function DeadlineCheck({ view, timezone }: RowProps & { timezone: string }) {
  const detail = usePeriodSla(view.periodId).data;
  if (!detail) return null;
  const { sla, lastRejection } = detail;
  const hold = detail.holds.find((h) => h.endedAt === null) ?? null;
  const rejection = lastRejection && view.revision.lifecycle === 'draft' ? lastRejection : null;
  const stage = sla.stage === 'preparation' || sla.stage === 'review';
  if (!stage && !hold && !rejection) return null;
  const due = sla.stage === 'preparation' ? sla.submitDueAt : sla.approveDueAt;
  return (
    <CloseCheckRow
      tone={sla.overdue ? 'warning' : 'neutral'}
      testId="close-check-deadline"
      label={stage ? <>Deadline · {sla.stage === 'preparation' ? 'submit' : 'approve'} by <PlantTime iso={due} tz={timezone} short /></> : 'Deadline'}
      value={sla.onHold ? 'Waiting for data' : sla.overdue ? 'Overdue' : 'On time'}
    >
      {hold && (
        <p data-testid="sla-hold">
          Waiting for {HOLD_KIND_LABELS[hold.kind].toLowerCase()} since <PlantTime iso={hold.startedAt} tz={timezone} short />: {hold.reason}
        </p>
      )}
      {rejection && <RejectionFacts view={view} rejection={rejection} timezone={timezone} />}
    </CloseCheckRow>
  );
}

/** An approver's separation of duties on a revision in review: who submitted it and whether this user may decide it. */
export function DutiesCheck({ view }: RowProps) {
  const { canApproveRevisions, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  const by = view.revision.submittedBy;
  const users = useUserNames(by ? [by] : []);
  if (!canApproveRevisions || view.revision.lifecycle !== 'in_review' || view.revision.isStale) return null;
  const gate = approveGate(view, userId, isSuperAdmin);
  const duties = gate.code === 'SEPARATION_OF_DUTIES';
  return (
    <CloseCheckRow tone={duties ? 'danger' : gate.allowed ? 'success' : 'warning'} testId="close-check-duties" label={`Separation of duties${by ? ` · submitted by ${users.nameOf(by)}` : ''}`} value={gate.allowed ? 'you may approve' : duties ? 'not you' : 'waits'}>
      {gate.reason}
    </CloseCheckRow>
  );
}

/** The month of a period still being drafted or reviewed, when it is no longer open (the server's close state). */
export function MonthCheck({ view }: RowProps) {
  const month = view.monthClose;
  if (!month || month.state === 'open' || view.revision.lifecycle === 'approved') return null;
  const href = month.monthKey ? `/month-close?month=${encodeURIComponent(month.monthKey)}` : '/month-close';
  return (
    <CloseCheckRow
      tone={month.state === 'locked' ? 'warning' : 'neutral'}
      testId="close-check-month"
      label="Month close"
      value={CLOSE_STATE_LABELS[month.state]}
      action={
        <Link className={LINK_CLASS} to={href}>
          Month close
        </Link>
      }
    />
  );
}

/**
 * The production day of a shift (owner P02 D10): its shifts' workflow, Certify when it is ready and the way to the
 * statement's day page instead of a second statement. A whole-day period has its day state as a label and Certify in
 * the header instead.
 */
export function DayCheck({ view }: RowProps) {
  const pref = useCalendarPreference();
  const { day, period } = usePeriodDay(view.periodId);
  if (view.isDayGrain || !day || !period) return null;
  const shifts = day.periods.map((p) => `${p.shiftName ?? 'Day'} shift ${(WORKFLOW_LABELS[p.workflow as GridWorkflowState] ?? p.workflow).toLowerCase()}`).join(' · ');
  const tone = toneOf(DAY_STATE_TONES, day.state);
  return (
    <CloseCheckRow
      tone={tone === 'success' ? 'success' : 'neutral'}
      testId="close-check-day"
      label={`Production day ${formatShortDate(day.localDate, pref, false)}${shifts ? ` · ${shifts}` : ''}`}
      value={labelOf(DAY_STATE_LABELS, day.state)}
      action={
        <>
          <CertifyDayAction periodId={view.periodId} />
          <Link className={LINK_CLASS} to={statementDayHref(day.localDate, '', { unitIds: [period.unitId], approvedOnly: false })} data-testid="day-accounting-link">
            Day accounting
          </Link>
        </>
      }
    >
      {day.certification?.state === 'reopened' ? <p data-testid="day-reopened">Reopened by a correction: {day.certification.reopenReason}</p> : null}
    </CloseCheckRow>
  );
}
