import type { ReactNode } from 'react';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { StackedCell, type StackedLine } from '@/features/ux-kit/data-table';
import { labelOf, READINESS_LABELS } from '@/features/ux-kit/labels';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { ResidualBadge } from '@/features/ux-kit/residual-badge';
import { WorkflowBadge } from '@/features/ux-kit/workflow-badge';
import { formatShortDateTime, type CalendarPreference, type DateDisplayOptions } from '@/lib/dates';
import { formatRatioPercent, QUALITY_LABELS } from '../model/display';
import { dueFactsOf } from '../model/due-facts';
import { figureText } from '../model/period-grid-units';
import { periodRowLabel } from '../model/period-row-label';
import { DueCell } from './period-grid-cells';

export interface PeriodStackedRowProps {
  row: PeriodSummaryView;
  timezone: string;
  pref: CalendarPreference;
  /** the row's own grain, whether dates carry the year, and the Inputs heading of the listed rows ("Declared (OT)") */
  label: { isDay: boolean; withYear: boolean; inputs: string };
}

const coverageOf = (ratio: string | null, pref: CalendarPreference) => (ratio === null ? 'no actuals' : `${formatRatioPercent(ratio, pref.digits)} covered`);

/** A class word with the heading it had in the wide table; "Inputs complete" already names it. */
const headed = (heading: string, value: string) => (value.toLowerCase().startsWith(heading.toLowerCase()) ? value : `${heading}: ${value}`);

/** Line 4: "Target 228.15 · Actual 126.04 (100 % covered) · Gap 102.11 · Attributed 38.95" (the unit is on line 2). */
function figureParts(row: PeriodSummaryView, pref: CalendarPreference, uom: string | null): ReactNode[] {
  const plan = row.plan;
  const text = (value: string | null | undefined) => figureText(value, uom, pref.digits);
  return [
    <span key="target" data-testid="cell-target">Target {text(plan?.target)}</span>,
    <span key="actual" data-testid="cell-actual">Actual {text(plan?.actual)} ({coverageOf(row.coverageRatio, pref)})</span>,
    <span key="gap" data-testid="cell-gap">Gap {text(plan?.gap)}</span>,
    <span key="attributed" data-testid="cell-attributed">Attributed {text(plan?.attributed)}</span>,
  ];
}

/** Line 5: data quality, inputs and "Calculated 12 Nov 08:08"; a fact the row does not have is left out. */
function stateParts(row: PeriodSummaryView, label: PeriodStackedRowProps['label'], calculated: string | null): string[] {
  const quality = row.qualityStates.map((state) => labelOf(QUALITY_LABELS, state)).join(', ');
  const inputs = row.stateReadiness ? headed(label.inputs, labelOf(READINESS_LABELS, row.stateReadiness)) : null;
  return [quality ? headed('Data quality', quality) : null, inputs, calculated ? `Calculated ${calculated}` : null].filter((part): part is string => part !== null);
}

type Label = PeriodStackedRowProps['label'];
type DateOpts = DateDisplayOptions;

/** Line 1: "1 Nov · Morning · 06:00" (no time for a whole-day period) and the Workflow badge. */
function periodLine(row: PeriodSummaryView, timezone: string, pref: CalendarPreference, label: Label): StackedLine {
  const start = label.isDay ? [] : [<PlantTime key="start" iso={row.utcStart} tz={timezone} withZone={false} />];
  return { parts: [periodRowLabel(row, label.isDay, pref, label.withYear), ...start], badge: <WorkflowBadge state={row.workflowState} />, tone: 'strong', keepWhole: true };
}

/** Line 2: "Unaccounted 63.16 t" with its state badge; the row's unit is said here. */
function residualLine(row: PeriodSummaryView, pref: CalendarPreference): StackedLine {
  const plan = row.plan;
  return { parts: [`Unaccounted ${figureText(plan?.residual, plan?.uom, pref.digits)}`], badge: <ResidualBadge state={plan?.residualState ?? 'not_computable'} />, keepWhole: true, testId: 'cell-residual' };
}

/** Line 3: the Due cell of the wide grid, left out when it would only read "—". */
function dueLine(row: PeriodSummaryView, dateOpts: DateOpts, withYear: boolean): StackedLine {
  return { parts: dueFactsOf(row, dateOpts, withYear) ? [<DueCell key="due" row={row} dateOpts={dateOpts} withYear={withYear} />] : [] };
}

/** "12 Nov 08:08": when the current calculation run finished (its start while it runs); null before the first run. */
function calculatedAt(row: PeriodSummaryView, dateOpts: DateOpts, withYear: boolean): string | null {
  return row.run ? formatShortDateTime(row.run.completedAt ?? row.run.startedAt, dateOpts, withYear) : null;
}

/** The unit of the figures on line 4: none while line 2 states it, the row's unit when Unaccounted has no figure. */
function figureUnit(row: PeriodSummaryView): string | null {
  const plan = row.plan;
  const residualKnown = plan?.residual !== null && plan?.residual !== undefined;
  return residualKnown ? null : (plan?.uom ?? null);
}

/** The data attributes the specs read on a period row. */
function rowAttributes(row: PeriodSummaryView, isDay: boolean) {
  return { 'data-period-id': row.periodId, 'data-residual-state': row.plan?.residualState ?? 'not_computable', 'data-workflow': row.workflowState, 'data-grain': isDay ? 'day' : 'shift' };
}

/**
 * One period as a stacked row below 640 px, in decision order (UI review 9.3, X16): the period with its Workflow badge,
 * "Unaccounted 63.16 t" with its state, the Due line(s), then the figures and the states, muted. Every column's fact is
 * there; the table row around it keeps the click, the keyboard opening and the name "Open period …".
 */
export function PeriodStackedRow({ row, timezone, pref, label }: PeriodStackedRowProps) {
  const dateOpts = { timeZone: timezone, ...pref };
  return (
    <StackedCell
      testId="period-row"
      attributes={rowAttributes(row, label.isDay)}
      lines={[
        periodLine(row, timezone, pref, label),
        residualLine(row, pref),
        dueLine(row, dateOpts, label.withYear),
        { parts: figureParts(row, pref, figureUnit(row)), tone: 'muted', keepWhole: true },
        { parts: stateParts(row, label, calculatedAt(row, dateOpts, label.withYear)), tone: 'muted', keepWhole: true },
      ]}
    />
  );
}
