import type { BadActorItemView, BadActorReportView } from '@/api/v2/types/bad-actors';
import { StackedCell, unitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { Quantity } from '@/features/ux-kit/quantity';
import { plural } from '@/features/ux-kit/format/plural';
import { AssetLink, InvestigationCell, QuantityCell, TriggerCell, ValueCell } from './bad-actor-cells';

/** What the cells need: the report (window, unit, grouping), the plant's number format and the failure-mode names. */
export interface BadActorColumnContext {
  report: BadActorReportView;
  number: (value: number) => string;
  modeName: (identity: string | null) => string;
}

/**
 * From 640 px (rulings S7, 21.5): # · Asset · (Failure mode) · the figures under headings that carry the unit and the
 * currency · Incidents · Unplanned downtime · Bad-actor trigger · Investigation; rows in the server's order.
 */
export function wideColumns({ report, number, modeName }: BadActorColumnContext): Array<DataTableColumn<BadActorItemView>> {
  const mode: Array<DataTableColumn<BadActorItemView>> =
    report.groupBy === 'failure_mode' ? [{ id: 'mode', header: 'Failure mode', cell: (item) => modeName(item.failureMode) }] : [];
  return [
    { id: 'rank', header: '#', align: 'right', cell: (item) => number(item.rank) },
    { id: 'asset', header: 'Asset', cell: (item) => <AssetLink item={item} report={report} /> },
    ...mode,
    { id: 'quantity', ...unitHeading('Approved lost quantity', report.uom), align: 'right', nowrap: true, cell: (item) => <QuantityCell item={item} /> },
    { id: 'value', ...unitHeading('Approved value', report.currency), align: 'right', cell: (item) => <ValueCell item={item} /> },
    { id: 'stops', header: 'Incidents', align: 'right', cell: (item) => number(item.stops) },
    { id: 'downtime', header: 'Unplanned downtime', align: 'right', nowrap: true, cell: (item) => <DurationText seconds={item.downtimeSeconds} /> },
    { id: 'trigger', header: 'Bad-actor trigger', cell: (item) => <TriggerCell item={item} /> },
    { id: 'investigation', header: 'Investigation', cell: (item) => <InvestigationCell item={item} /> },
  ];
}

/** "Approved 28.00 t · 4,200.00 USD"; "No approved loss" when the asset has no approved quantity. */
function approvedLine(item: BadActorItemView, report: BadActorReportView) {
  const quantity = item.quantity === null ? 'No approved loss' : <span>Approved <Quantity value={item.quantity} uom={report.uom} /></span>;
  return [<span key="quantity">{quantity}</span>, <ValueCell key="value" item={item} withCurrency />];
}

/**
 * Below 640 px each row is stacked lines (rulings S11, 21.13): "#1 · CODE · Name"; the failure mode when grouped by it;
 * the approved figures with their unit and currency; incidents and unplanned downtime; the trigger; last the
 * investigation. Every fact of the wide row is kept.
 */
export function stackedColumns({ report, number, modeName }: BadActorColumnContext): Array<DataTableColumn<BadActorItemView>> {
  const byMode = report.groupBy === 'failure_mode';
  return [
    {
      id: 'asset',
      header: 'Asset',
      cell: (item) => (
        <StackedCell
          testId="bad-actor-stacked"
          lines={[
            { parts: [`#${number(item.rank)}`, <AssetLink key="asset" item={item} report={report} />], tone: 'strong' },
            { parts: byMode ? [modeName(item.failureMode)] : [], tone: 'muted' },
            { parts: approvedLine(item, report), tone: 'muted' },
            { parts: [plural(item.stops, 'incident', 'incidents'), <span key="downtime"><DurationText seconds={item.downtimeSeconds} /> unplanned</span>], tone: 'muted', keepWhole: true },
            { parts: [<TriggerCell key="trigger" item={item} />] },
          ]}
          action={<InvestigationCell item={item} />}
        />
      ),
    },
  ];
}
