import { useId } from 'react';
import { useCertifyDay, useProductionDay } from '@/api/v2/queries/production-days';
import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import type { GridWorkflowState } from '@/api/v2/types/period-overview';
import type { DayView } from '@/api/v2/types/production-day';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { DataState } from '@/features/ux-kit/data-state';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import { DAY_STATE_LABELS, DAY_STATE_TONES, labelOf } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { usePeriodRegime } from '../hooks/use-period-regime';
import { WORKFLOW_LABELS } from '../model/display';
import { dayHelp } from '../model/review-card-help';
import { CertifyDayButton } from './certify-day-button';
import { DayCodingGate } from './day-coding-gate';
import { DayStatement } from './day-statement';

function Rollup({ day, isDay }: { day: DayView; isDay: boolean }) {
  const { digits } = useCalendarPreference();
  if (day.rollup.length === 0) return null;
  return (
    <p className="text-sm" data-testid="day-rollup">
      {isDay ? 'Day total (approved period):' : 'Day total (approved shifts):'}{' '}
      {day.rollup.map((r) => `${r.actual === null ? '—' : formatDecimal(r.actual, 2, digits)} of ${r.target === null ? '—' : formatDecimal(r.target, 2, digits)}${r.uom ? ` ${r.uom}` : ''}${isDay ? '' : ` (${r.periods} shifts)`}`).join('; ')}
    </p>
  );
}

/** The day's state as tone, glyph and word (`DAY_STATE_TONES`, page 10 ruling 21), and who decided it when self-decided. */
function DayState({ day }: { day: DayView }) {
  const tone = toneOf(DAY_STATE_TONES, day.state);
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="day-state">
        {labelOf(DAY_STATE_LABELS, day.state)}
      </StatusBadge>
      <SelfDecisionBadge selfDecided={day.certification?.selfDecided} kind="decided" />
    </span>
  );
}

/** The day's shifts with their workflow; none on a day-grain period, whose one period is this one (each fact once, 10.6). */
function DayPeriods({ day, isDay }: { day: DayView; isDay: boolean }) {
  if (isDay) return null;
  return (
    <ul className="flex flex-wrap gap-3 text-xs">
      {day.periods.map((p) => (
        <li key={p.periodId}>
          {p.shiftName ?? 'Day'}: {WORKFLOW_LABELS[p.workflow as GridWorkflowState] ?? p.workflow}
        </li>
      ))}
    </ul>
  );
}

/** A day that failed to load (e.g. 422 POLICY_NOT_APPROVED, owner N4) reads in place: no coding verdict, no Certify. */
function DayLoadError({ localDate, error, onRetry }: { localDate: string; error: unknown; onRetry: () => void }) {
  const pref = useCalendarPreference();
  if (!error) return null;
  return (
    <Section framed title={`Production day ${formatShortDate(localDate, pref, false)}`} headingLevel={3}>
      <DataState state="error" error={error} onRetry={onRetry} />
    </Section>
  );
}

/**
 * The production day of the period (owner decision 14 Oct 2026, SME R2), the "Production day 29 Oct" card (page 10
 * ruling 21): its shifts' workflow, the roll-up of the approved shifts and the one approval that certifies the day —
 * plant management, never a submitter of its shifts (the server decides; a disabled Certify says why). A framed card
 * (UI review X20). On a day-grain period the day is this period (10.6): no period list, the day statement folded under
 * the roll-up, the day's coding verdict one line; shift-grain days keep their shift list and an open statement.
 */
export function DayCertificationPanel({ unitId, localDate }: { unitId: string; localDate: string }) {
  const pref = useCalendarPreference();
  const { canCertifyDay, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  const submitterId = useId();
  const query = useProductionDay(unitId, localDate);
  const certify = useCertifyDay();
  const day = query.data;
  const { isDay, isDeclared } = usePeriodRegime({ ...day, unitId });
  if (!day) return <DayLoadError localDate={localDate} error={query.error} onRetry={() => void query.refetch()} />;
  const submitted = !isSuperAdmin && day.periods.some((p) => p.submittedBy === userId);
  const offered = canCertifyDay && day.state === 'ready';
  return (
    <Section framed title={`Production day ${formatShortDate(day.localDate, pref, false)}`} headingLevel={3} titleAside={<DayState day={day} />} help={dayHelp(isDay)}>
      <div className="space-y-2" data-testid="day-certification" data-state={day.state}>
        {offered && (
          <CertifyDayButton day={day} disabled={certify.isPending || submitted} describedBy={submitted ? submitterId : undefined} onCertify={() => certify.submit({ unitId, localDate })} isDay={isDay} declared={isDeclared} />
        )}
        <DayPeriods day={day} isDay={isDay} />
        <Rollup day={day} isDay={isDay} />
        <DayStatement accounting={day.accounting} collapsed={isDay} />
        <DayCodingGate gate={day.codingGate} declared={isDeclared} />
        {offered && submitted && <p id={submitterId} className="text-xs text-muted-foreground">You submitted a shift of this day; another manager certifies it.</p>}
        {day.certification?.state === 'reopened' && <p className="text-xs" data-testid="day-reopened">Reopened by a correction: {day.certification.reopenReason}</p>}
        {certify.error ? <FriendlyErrorAlert error={certify.error} /> : null}
      </div>
    </Section>
  );
}

/** The day panel of a period: its unit and operational date come from the period record. */
export function PeriodDayPanel({ periodId }: { periodId: string }) {
  const period = useProductionPeriod(periodId).data?.data;
  if (!period) return null;
  return <DayCertificationPanel unitId={period.unitId} localDate={period.localDate} />;
}
