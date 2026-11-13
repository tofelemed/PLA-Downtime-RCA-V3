import { useMemo } from 'react';
import { useLossLinePage } from '@/api/v2/queries/rca-pickers';
import type { LossLinePickerView } from '@/api/v2/types/rca-pickers';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf } from '@/features/ux-kit/labels';
import { LOSS_KIND_LABELS } from '@/features/ux-kit/labels/workflow-labels';
import { Quantity } from '@/features/ux-kit/quantity';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { hasWindow, lossLineKey, pickerWindow, type LinkPickerFilters } from '../model/link-picker';
import { useRcaFormat } from '../use-rca-format';
import { useUnitNames } from '../use-unit-names';
import { LinkRowButton, type PickerProps } from './link-row-button';

interface Context extends Pick<PickerProps, 'onLink' | 'busy' | 'linkedIds'> {
  linkedKeys: ReadonlySet<string>;
  day: (value: string | null) => string;
  unitName: (id: string | null) => string;
  /** from 640 px every column; below it one stacked column (page 19 ruling 40) */
  wide: boolean;
}

const dayText = (line: LossLinePickerView, context: Context) => `${context.day(line.localDate)}${line.shiftName ? ` · ${line.shiftName}` : ''}`;

const linkButton = (line: LossLinePickerView, context: Context) => (
  <LinkRowButton targetId={line.id} label={`Link loss line of ${context.day(line.localDate)}`} linkedElsewhere={context.linkedKeys.has(lossLineKey(line))} {...context} />
);

/** Below 640 px: day · shift · unit; kind · quantity; reason · cause event; then Link. */
function stackedColumn(context: Context): DataTableColumn<LossLinePickerView> {
  return {
    id: 'line',
    header: 'Loss line',
    cell: (line) => (
      <StackedCell
        lines={[
          { parts: [dayText(line, context), context.unitName(line.unitId)], tone: 'strong' },
          { parts: [labelOf(LOSS_KIND_LABELS, line.kind), <Quantity key="q" value={line.quantity} uom={line.uom} />], keepWhole: true },
          { parts: [line.reasonName ?? line.reasonCode ?? 'Not coded', ...(line.causeEventDescription ? [line.causeEventDescription] : [])], tone: 'muted' },
        ]}
        action={linkButton(line, context)}
      />
    ),
  };
}

function columnsOf(context: Context): DataTableColumn<LossLinePickerView>[] {
  if (!context.wide) return [stackedColumn(context)];
  return [
    { id: 'day', header: 'Day', cell: (line) => dayText(line, context), nowrap: true },
    { id: 'unit', header: 'Unit', cell: (line) => context.unitName(line.unitId) },
    { id: 'kind', header: 'Kind', cell: (line) => labelOf(LOSS_KIND_LABELS, line.kind) },
    { id: 'quantity', header: 'Quantity', cell: (line) => <Quantity value={line.quantity} uom={line.uom} />, align: 'right', nowrap: true },
    { id: 'reason', header: 'Reason', cell: (line) => line.reasonName ?? line.reasonCode ?? <span className="text-muted-foreground">Not coded</span> },
    { id: 'cause', header: 'Cause event', cell: (line) => line.causeEventDescription ?? <span className="text-muted-foreground">—</span> },
    {
      id: 'link',
      header: <span className="sr-only">Link</span>,
      cell: (line) => linkButton(line, context),
    },
  ];
}

export interface LossLinePickerProps extends PickerProps {
  filters: LinkPickerFilters;
  /** `linkedLossLineKeys` of the case: lines linked under an earlier run's id read "Linked" too */
  linkedKeys?: ReadonlySet<string>;
}

const NO_KEYS: ReadonlySet<string> = new Set();

/** Approved loss lines of the plan ledger (`GET /v2/loss-lines`), newest period first; "Link" links one. */
export function LossLinePicker({ filters, onLink, busy, linkedIds, linkedKeys = NO_KEYS }: LossLinePickerProps) {
  const { shortDay: day, timezone } = useRcaFormat();
  const { unitName } = useUnitNames();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const window = hasWindow(filters) ? pickerWindow(filters, timezone) : {};
  const paged = useLossLinePage({
    ...window,
    unitIds: filters.unitId ? [filters.unitId] : undefined,
    reasonCodeIds: filters.reasonCodeId ? [filters.reasonCodeId] : undefined,
    q: filters.q.trim() || undefined,
  });
  const columns = useMemo(() => columnsOf({ day, unitName, onLink, busy, linkedIds, linkedKeys, wide }), [day, unitName, onLink, busy, linkedIds, linkedKeys, wide]);
  return (
    <div data-testid="loss-line-picker">
      <DataTable
        caption="Approved loss lines"
        columns={columns}
        rows={paged.rows}
        getRowKey={(line) => line.id}
        pager={paged.pager}
        status={paged.status}
        empty={{ title: 'No loss lines', text: 'No approved loss line matches these filters.' }}
      />
    </div>
  );
}
