import type { ReactNode } from 'react';
import type { KpiAggregateView, ReliabilityRowView } from '@/api/v2/types/reports';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import type { DigitSystem } from '@/lib/dates';
import { formatCount, reasonText, REPAIR_COLUMNS } from '../model/kpi-display';

type UnitName = (id: string) => string;

/** A server figure as a duration, or its reason in words alone ("No failures in the window"); "—" without either. */
function figureOf(view: KpiAggregateView): ReactNode {
  if (view.value !== null) return <DurationText seconds={view.value} />;
  return <span className="text-muted-foreground">{reasonText(view.reason) ?? '—'}</span>;
}

const unitOf = (row: ReliabilityRowView, unitName: UnitName) => (
  <span data-testid="reliability-row" data-unit-id={row.unitId}>
    {unitName(row.unitId)}
  </span>
);

const mtbfOf = (row: ReliabilityRowView) => <span data-testid="mtbf">{figureOf(row.mtbf)}</span>;

const exposureOf = (row: ReliabilityRowView) => (
  <span data-testid="exposure">
    <DurationText seconds={row.exposureSeconds} />
  </span>
);

/** From 640 px (page 17 rulings 8–10, 19): Unit · MTBF · Failures · Exposure · both means, every value right-aligned. */
function wideColumns(unitName: UnitName, digits: DigitSystem): DataTableColumn<ReliabilityRowView>[] {
  return [
    { id: 'unit', header: 'Unit', nowrap: true, cell: (row) => unitOf(row, unitName) },
    { id: 'mtbf', header: 'MTBF', align: 'right', cell: mtbfOf },
    { id: 'failures', header: 'Failures', align: 'right', cell: (row) => formatCount(row.failures, digits) },
    { id: 'exposure', header: 'Exposure', align: 'right', cell: exposureOf },
    ...REPAIR_COLUMNS.map((column) => ({
      id: column.testId,
      header: <span data-testid={column.testId}>{column.title}</span>,
      headerLabel: column.title,
      align: 'right' as const,
      cell: (row: ReliabilityRowView) => figureOf(column.view(row)),
    })),
  ];
}

/** Below 640 px each unit is stacked lines (UI review X16): the unit, MTBF · Failures · Exposure, then each mean by its full name. */
function stackedColumns(unitName: UnitName, digits: DigitSystem): DataTableColumn<ReliabilityRowView>[] {
  const means = (row: ReliabilityRowView) =>
    REPAIR_COLUMNS.map((column) => ({ parts: [<span key={column.testId}>{column.title} {figureOf(column.view(row))}</span>], tone: 'muted' as const }));
  return [
    {
      id: 'unit',
      header: 'Unit',
      cell: (row) => (
        <StackedCell
          testId="reliability-stacked"
          lines={[
            { parts: [unitOf(row, unitName)] },
            { parts: [<span key="mtbf">MTBF {mtbfOf(row)}</span>, `Failures ${formatCount(row.failures, digits)}`, <span key="exposure">Exposure {exposureOf(row)}</span>], tone: 'muted', keepWhole: true },
            ...means(row),
          ]}
        />
      ),
    },
  ];
}

/**
 * The reliability table's columns: per unit MTBF, Failures, Exposure (MTBF's basis) and the two repair means side by
 * side under their full names, each value the server's (formatted only) or its reason; no total. Every row in one font
 * weight (owner 13 Dec 2026). Below 640 px one stacked column keeps every fact.
 */
export function reliabilityColumns(unitName: UnitName, digits: DigitSystem, wide = true): DataTableColumn<ReliabilityRowView>[] {
  return wide ? wideColumns(unitName, digits) : stackedColumns(unitName, digits);
}
