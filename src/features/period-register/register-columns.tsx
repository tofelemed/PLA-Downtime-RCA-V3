import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { formatRatioPercent } from '@/features/plan-dashboard/model/display';
import { figureText } from '@/features/plan-dashboard/model/period-grid-units';
import { OverdueBadge } from '@/features/plan-dashboard/sla/sla-badges';
import { StackedCell, unitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { shiftWord } from '@/features/ux-kit/labels';
import { ResidualBadge } from '@/features/ux-kit/residual-badge';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { WorkflowBadge } from '@/features/ux-kit/workflow-badge';
import { formatShortDate, formatShortDateTime, type DateDisplayOptions, type DigitSystem } from '@/lib/dates';
import { basisText, grainText, type RegisterRegime } from './model/register-regime';

type Row = PeriodSummaryView;
type Figure = 'target' | 'actual' | 'gap' | 'residual';

export interface RegisterColumnOptions {
  dateOpts: DateDisplayOptions;
  digits: DigitSystem;
  /** whether a plant date or time carries its year (outside the current plant year) */
  withYear: (value: string | null | undefined) => boolean;
  /** the one unit every row with figures shares (in the headings), else null (in each cell) */
  uom: string | null;
  /** grain and basis shared by every listed row are said once in the card head; columns only when rows differ */
  regime: RegisterRegime;
  /** the Plan column, only when a listed period has a plan: its name, or "OT target" for a period without one */
  planName: ((row: Row) => string) | null;
  /** the period's one name (`periodName`), for the narrow layout */
  nameOf: (row: Row) => string;
}

/** The shift of a shift period ("Day shift", "Shift A"); "—" for a whole-day period, which has none. */
export const shiftText = (row: Row) => (row.isDayGrain || !row.shiftName?.trim() ? '—' : shiftWord(row.shiftName));

/**
 * Due, one value (owner 13 Dec: never two values in a cell): Overdue (server verdict), Waiting for data while the
 * clock is paused, else the current stage's due time, else "—".
 */
export function DueValue({ row, dateOpts, withYear }: { row: Row; dateOpts: DateDisplayOptions; withYear: RegisterColumnOptions['withYear'] }) {
  const sla = row.sla;
  if (!sla || sla.stage === 'done') return <span data-testid="register-due">—</span>;
  if (sla.overdue) return <OverdueBadge />;
  if (sla.onHold) return <StatusBadge tone="neutral" data-testid="register-due">Waiting for data</StatusBadge>;
  if (!sla.dueAt) return <span data-testid="register-due">—</span>;
  return <span data-testid="register-due">{formatShortDateTime(sla.dueAt, dateOpts, withYear(sla.dueAt))}</span>;
}

function figure(key: Figure, name: string, opts: RegisterColumnOptions): DataTableColumn<Row> {
  const cellUom = (row: Row) => (opts.uom ? null : row.plan?.uom);
  return {
    id: key,
    ...unitHeading(name, opts.uom),
    align: 'right',
    nowrap: true,
    cell: (row) => <span data-testid={`register-${key}`}>{figureText(row.plan?.[key], cellUom(row), opts.digits)}</span>,
  };
}

function regimeColumns(opts: RegisterColumnOptions): DataTableColumn<Row>[] {
  const columns: DataTableColumn<Row>[] = [];
  if (opts.regime.grain === null) columns.push({ id: 'grain', header: 'Grain', nowrap: true, cell: (row) => grainText(row) });
  if (opts.regime.basis === null) columns.push({ id: 'basis', header: 'Basis', nowrap: true, cell: (row) => basisText(row) });
  return columns;
}

/**
 * The register's columns (owner P02 D8, sample "Proposed register"): Date · Shift · (Grain · Basis when rows differ) ·
 * Planned · Actual good · Coverage · Shortfall · Unaccounted · Unaccounted state · State · Due · (Plan). One value per
 * cell, server figures as sent (signed), "—" when missing. "Gap" reads "Shortfall"; "Attributed" is not listed.
 */
export function registerColumns(opts: RegisterColumnOptions): DataTableColumn<Row>[] {
  const { dateOpts, withYear } = opts;
  const columns: DataTableColumn<Row>[] = [
    { id: 'date', header: 'Date', nowrap: true, cell: (row) => <span data-testid="register-row" data-period-id={row.periodId}>{formatShortDate(row.localDate, dateOpts, withYear(row.localDate))}</span> },
    { id: 'shift', header: 'Shift', nowrap: true, cell: shiftText },
    ...regimeColumns(opts),
    figure('target', 'Planned', opts),
    figure('actual', 'Actual good', opts),
    { id: 'coverage', header: 'Coverage', align: 'right', nowrap: true, cell: (row) => formatRatioPercent(row.coverageRatio, opts.digits) },
    figure('gap', 'Shortfall', opts),
    figure('residual', 'Unaccounted', opts),
    { id: 'residualState', header: 'Unaccounted state', nowrap: true, cell: (row) => <ResidualBadge state={row.plan?.residualState ?? null} /> },
    { id: 'state', header: 'State', nowrap: true, cell: (row) => <WorkflowBadge state={row.workflowState} /> },
    { id: 'due', header: 'Due', nowrap: true, cell: (row) => <DueValue row={row} dateOpts={dateOpts} withYear={withYear} /> },
  ];
  const planName = opts.planName;
  if (planName) columns.push({ id: 'plan', header: 'Plan', cell: (row) => planName(row) });
  return columns;
}

/** Below 640 px one stacked column: the period and its state, Shortfall and Unaccounted, then Due. */
export function registerStackedColumns(opts: RegisterColumnOptions): DataTableColumn<Row>[] {
  const fig = (value: string | null | undefined, row: Row) => figureText(value, row.plan?.uom, opts.digits);
  const cell = (row: Row) => (
    <StackedCell
      testId="register-row"
      attributes={{ 'data-period-id': row.periodId }}
      lines={[
        { parts: [opts.nameOf(row)], badge: <WorkflowBadge state={row.workflowState} /> },
        { parts: [`Shortfall ${fig(row.plan?.gap, row)}`, `Unaccounted ${fig(row.plan?.residual, row)}`], tone: 'muted' },
        { parts: [<DueValue key="due" row={row} dateOpts={opts.dateOpts} withYear={opts.withYear} />] },
      ]}
    />
  );
  return [{ id: 'period', header: 'Period', cell }];
}
