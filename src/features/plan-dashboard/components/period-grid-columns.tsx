import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { unitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf, READINESS_LABELS } from '@/features/ux-kit/labels';
import { WorkflowBadge } from '@/features/ux-kit/workflow-badge';
import { formatShortDateTime, type CalendarPreference } from '@/lib/dates';
import { formatRatioPercent, QUALITY_LABELS } from '../model/display';
import type { PeriodRegime } from '../model/period-regime';
import { figureText } from '../model/period-grid-units';
import { DueCell, PeriodCell, ResidualCell } from './period-grid-cells';
import { PeriodStackedRow } from './period-stacked-row';

/** The accounting mode facts the grid wording depends on (the listed periods' own regime). */
export type GridMode = PeriodRegime;

export const SHIFT_COMPUTED_GRID_MODE: GridMode = { isDay: false, isDeclared: false };

/** What the page's rows share: one unit for the headings (ruling 11) and whether dates need the year (ruling 15). */
export interface GridColumnOptions {
  uom: string | null;
  withYear: boolean;
}

const NO_OPTIONS: GridColumnOptions = { uom: null, withYear: false };

const coverageText = (ratio: string | null, pref: CalendarPreference) => (ratio === null ? 'no actuals' : `${formatRatioPercent(ratio, pref.digits)} covered`);

type Figure = 'target' | 'gap' | 'attributed';

/** "Declared (OT)" when every listed row is declared, else "Inputs". */
const inputsHeading = (mode: GridMode) => (mode.isDeclared ? 'Declared (OT)' : 'Inputs');

/**
 * Columns of the period grid: server figures (the unit in the heading while every row has one, else in each cell),
 * the Unaccounted state and the workflow state as badges, readiness ≠ workflow, dates in the plant's short form.
 */
export function periodGridColumns(timezone: string, pref: CalendarPreference, mode: GridMode = SHIFT_COMPUTED_GRID_MODE, opts: GridColumnOptions = NO_OPTIONS): DataTableColumn<PeriodSummaryView>[] {
  const cellUom = (row: PeriodSummaryView) => (opts.uom ? null : row.plan?.uom);
  const figure = (key: Figure, name: string): DataTableColumn<PeriodSummaryView> => ({
    id: key,
    ...unitHeading(name, opts.uom),
    align: 'right',
    nowrap: true,
    cell: (row) => <span data-testid={`cell-${key}`}>{figureText(row.plan?.[key], cellUom(row), pref.digits)}</span>,
  });
  const dateOpts = { timeZone: timezone, ...pref };
  return [
    { id: 'period', header: 'Period', nowrap: true, cell: (row) => <PeriodCell row={row} timezone={timezone} pref={pref} label={{ isDay: row.isDayGrain ?? mode.isDay, withYear: opts.withYear }} /> },
    figure('target', 'Target'),
    {
      id: 'actual',
      ...unitHeading('Actual', opts.uom),
      align: 'right',
      nowrap: true,
      cell: (row) => (
        <span data-testid="cell-actual">
          {figureText(row.plan?.actual, cellUom(row), pref.digits)}
          <span className="block text-xs text-muted-foreground">{coverageText(row.coverageRatio, pref)}</span>
        </span>
      ),
    },
    figure('gap', 'Gap'),
    figure('attributed', 'Attributed'),
    { id: 'residual', ...unitHeading('Unaccounted', opts.uom), align: 'right', nowrap: true, cell: (row) => <ResidualCell row={row} uom={cellUom(row)} digits={pref.digits} /> },
    { id: 'quality', header: 'Data quality', cell: (row) => <span className="text-xs">{row.qualityStates.map((q) => labelOf(QUALITY_LABELS, q)).join(', ') || '—'}</span> },
    { id: 'readiness', header: inputsHeading(mode), cell: (row) => <span className="text-xs">{labelOf(READINESS_LABELS, row.stateReadiness)}</span> },
    { id: 'workflow', header: 'Workflow', cell: (row) => <WorkflowBadge state={row.workflowState} /> },
    { id: 'due', header: 'Due', nowrap: true, cell: (row) => <DueCell row={row} dateOpts={dateOpts} withYear={opts.withYear} /> },
    {
      id: 'calculated',
      header: 'Calculated',
      nowrap: true,
      cell: (row) => (row.run ? <span className="text-xs">{formatShortDateTime(row.run.completedAt ?? row.run.startedAt, dateOpts, opts.withYear)}</span> : '—'),
    },
  ];
}

/**
 * Below 640 px the grid has one column whose cell is the period as a stacked row (UI review 9.3, X16, the pattern of
 * page 3's loss events): every fact of the wide row in decision order, the unit beside the Unaccounted figure.
 */
export function periodStackedColumns(timezone: string, pref: CalendarPreference, mode: GridMode = SHIFT_COMPUTED_GRID_MODE, opts: GridColumnOptions = NO_OPTIONS): DataTableColumn<PeriodSummaryView>[] {
  const label = (row: PeriodSummaryView) => ({ isDay: row.isDayGrain ?? mode.isDay, withYear: opts.withYear, inputs: inputsHeading(mode) });
  return [{ id: 'period', header: 'Period', cell: (row) => <PeriodStackedRow row={row} timezone={timezone} pref={pref} label={label(row)} /> }];
}
