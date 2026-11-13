import type { ReactNode } from 'react';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference, type DigitSystem } from '@/lib/dates';
import type { ScheduleClass, TrendGroup } from '../model/downtime-filters';
import { formatCount } from '../model/kpi-display';
import type { TrendRow } from '../model/trend-rows';
import type { TrendUnit } from '../model/trend-help';

export interface TrendValuesTableProps {
  rows: readonly TrendRow[];
  classes: readonly ScheduleClass[];
  unit: TrendUnit;
  grain: TrendGroup;
}

const GRAIN_HEADING: Readonly<Record<TrendGroup, string>> = { shift: 'Shift', day: 'Day', week: 'Week', month: 'Month' };

function valueOf(row: TrendRow, scheduleClass: ScheduleClass, unit: TrendUnit, digits: DigitSystem): ReactNode {
  const value = row.values[scheduleClass] ?? null;
  return unit === 's' ? <DurationText seconds={value} /> : formatCount(value, digits);
}

/** From 640 px: the grain ("Day"), then one column per class (page 13 ruling 24). */
function wideColumns({ classes, unit, grain }: Omit<TrendValuesTableProps, 'rows'>, digits: DigitSystem): DataTableColumn<TrendRow>[] {
  return [
    { id: 'bucket', header: GRAIN_HEADING[grain], nowrap: true, cell: (row) => row.label },
    ...classes.map((scheduleClass) => ({
      id: scheduleClass,
      header: labelOf(SCHEDULE_CLASS_LABELS, scheduleClass),
      align: 'right' as const,
      nowrap: true,
      cell: (row: TrendRow) => valueOf(row, scheduleClass, unit, digits),
    })),
  ];
}

/** Below 640 px each row is stacked (X16): the day, then each class with a value, named by the class. */
function stackedColumns({ classes, unit, grain }: Omit<TrendValuesTableProps, 'rows'>, digits: DigitSystem): DataTableColumn<TrendRow>[] {
  const parts = (row: TrendRow) =>
    classes
      .filter((scheduleClass) => row.values[scheduleClass] !== undefined)
      .map((scheduleClass) => <span key={scheduleClass}>{labelOf(SCHEDULE_CLASS_LABELS, scheduleClass)} {valueOf(row, scheduleClass, unit, digits)}</span>);
  return [
    {
      id: 'bucket',
      header: GRAIN_HEADING[grain],
      cell: (row) => <StackedCell testId="trend-row" lines={[{ parts: [row.label], tone: 'strong', keepWhole: true }, { parts: parts(row), tone: 'muted', keepWhole: true }]} />,
    },
  ];
}

/** The trend's values as a table, behind "View values"; every class column is kept on phones as stacked rows. */
export function TrendValuesTable(props: TrendValuesTableProps) {
  const { digits } = useCalendarPreference();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const columns = (wide ? wideColumns : stackedColumns)(props, digits);
  return <DataTable caption="Trend values" columns={columns} rows={[...props.rows]} getRowKey={(row) => row.key} density="compact" />;
}
