import type { PlanPeriodView } from '@/api/v2/types/plans';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { labelOf } from '@/features/ux-kit/labels';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { Quantity } from '@/features/ux-kit/quantity';
import { formatOperationalDate, type CalendarPreference } from '@/lib/dates';
import { PERIOD_EXCLUSION_LABELS } from '../model/plan-labels';

export interface PreviewColumnsInput {
  timezone: string;
  productName: (id: string | null | undefined) => string;
  preference: CalendarPreference;
}

const statusOf = (p: PlanPeriodView) => (p.isExcluded ? `Excluded${p.exclusionKind ? ` (${labelOf(PERIOD_EXCLUSION_LABELS, p.exclusionKind)})` : ''}` : 'Eligible');

/** The day cell carries the markers end-to-end tests read. */
const dayCell = (period: PlanPeriodView, preference: CalendarPreference) => (
  <span key="day" data-testid="preview-period" data-shift={period.shiftName} data-target={period.target} data-excluded={period.isExcluded}>
    {formatOperationalDate(period.localDate, preference)}
  </span>
);

const intervalOf = (p: PlanPeriodView, timezone: string) => <PlantTimeRange short className="whitespace-nowrap text-xs" from={p.utcStart} to={p.utcEnd} tz={timezone} />;

/** From 640 px: every figure of a previewed period in its own column (ruling 10; Ask 34.4: sustained capacity kept). */
export function previewColumns({ timezone, productName, preference }: PreviewColumnsInput): DataTableColumn<PlanPeriodView>[] {
  return [
    { id: 'date', header: 'Date', nowrap: true, cell: (p) => dayCell(p, preference) },
    { id: 'shift', header: 'Shift', cell: (p) => p.shiftName },
    { id: 'interval', header: 'Interval', nowrap: true, cell: (p) => intervalOf(p, timezone) },
    { id: 'scheduled', header: 'Scheduled', align: 'right', nowrap: true, cell: (p) => <DurationText seconds={p.scheduledSeconds} variant="compact" /> },
    { id: 'product', header: 'Product', cell: (p) => productName(p.productId) },
    { id: 'target', header: 'Target', align: 'right', nowrap: true, cell: (p) => <span data-testid="period-target"><Quantity value={p.target} uom={p.quantityUom} /></span> },
    { id: 'planning', header: 'Planning capacity', align: 'right', nowrap: true, cell: (p) => <Quantity value={p.planningCapacityQty} uom={p.quantityUom} /> },
    { id: 'sustained', header: 'Sustained capacity', align: 'right', nowrap: true, cell: (p) => <Quantity value={p.sustainedCapacityQty} uom={p.quantityUom} /> },
    { id: 'status', header: 'Status', cell: statusOf },
  ];
}

/** Below 640 px each period is one stacked row with every fact of the wide row (X16). */
export function previewStackedColumns({ timezone, productName, preference }: PreviewColumnsInput): DataTableColumn<PlanPeriodView>[] {
  return [
    {
      id: 'period',
      header: 'Period',
      cell: (p) => (
        <StackedCell
          lines={[
            { parts: [dayCell(p, preference), p.shiftName, statusOf(p)], tone: 'strong', keepWhole: true },
            { parts: [intervalOf(p, timezone), <DurationText key="scheduled" seconds={p.scheduledSeconds} variant="compact" />] },
            { parts: [productName(p.productId), <span key="target" data-testid="period-target">Target <Quantity value={p.target} uom={p.quantityUom} /></span>] },
            { parts: [<span key="planning">Planning capacity <Quantity value={p.planningCapacityQty} uom={p.quantityUom} /></span>, <span key="sustained">Sustained capacity <Quantity value={p.sustainedCapacityQty} uom={p.quantityUom} /></span>], tone: 'muted' },
          ]}
        />
      ),
    },
  ];
}
