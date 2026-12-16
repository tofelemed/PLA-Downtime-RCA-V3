import type { BadActorItemView, BadActorReportView } from '@/api/v2/types/bad-actors';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { Quantity } from '@/features/ux-kit/quantity';
import { plural } from '@/features/ux-kit/format/plural';
import { twoLineHeading } from '../components/two-line-heading';
import { AssetLink, CodeCell, InvestigationCell, ModeCell, QuantityCell, StartCell, TriggerCell, ValueCell } from './bad-actor-cells';
import { rcaStateOfTrigger } from './bad-actor-model';

type Column = DataTableColumn<BadActorItemView>;

/** What the cells need: the report (window, unit, grouping), the plant's number format, the failure-mode names, the money gate. */
export interface BadActorColumnContext {
  report: BadActorReportView;
  number: (value: number) => string;
  modeName: (identity: string | null) => string;
  /** `canViewMoney`: without it the value column is not drawn (operators, SME I15) */
  withMoney: boolean;
  /** `canWriteRca`: the row button column only for investigation writers (no constant empty column for readers) */
  withStart: boolean;
}

const startColumn: Column = { id: 'start', header: <span className="sr-only">Investigate</span>, headerLabel: 'Investigate', nowrap: true, cell: (item) => <StartCell item={item} /> };

/**
 * The figures: the approved quantity and value under headings carrying the unit and the currency, incidents, downtime.
 * Long headings on two lines (owner 16 Dec 2026: the table fits its card from 1366 px without a scroller).
 */
function figureColumns({ report, number, withMoney }: BadActorColumnContext): Column[] {
  const value: Column[] = withMoney ? [{ id: 'value', ...twoLineHeading('Approved', 'value', report.currency), align: 'right', nowrap: true, cell: (item) => <ValueCell item={item} /> }] : [];
  return [
    { id: 'quantity', ...twoLineHeading('Approved', 'lost quantity', report.uom), align: 'right', nowrap: true, cell: (item) => <QuantityCell item={item} /> },
    ...value,
    { id: 'stops', header: 'Incidents', align: 'right', cell: (item) => number(item.stops) },
    { id: 'downtime', ...twoLineHeading('Unplanned', 'downtime'), align: 'right', nowrap: true, cell: (item) => <DurationText seconds={item.downtimeSeconds} /> },
  ];
}

/**
 * From 640 px (owner 14 Dec 2026, the shared table): # · Code · Asset · (Failure mode) · the figures · Bad-actor trigger ·
 * Investigation · the row button; one value per cell, rows in the server's order. Asset and failure mode are cut to
 * their column with the full name on hover; no column wraps (owner 16 Dec 2026).
 */
export function wideColumns(context: BadActorColumnContext): Column[] {
  const { report, number, modeName } = context;
  const mode: Column[] = report.groupBy === 'failure_mode' ? [{ id: 'mode', header: 'Failure mode', cell: (item) => <ModeCell name={modeName(item.failureMode)} /> }] : [];
  return [
    { id: 'rank', header: '#', align: 'right', cell: (item) => number(item.rank) },
    { id: 'code', header: 'Code', nowrap: true, cell: (item) => <CodeCell code={item.assetCode} /> },
    { id: 'asset', header: 'Asset', cell: (item) => <AssetLink item={item} report={report} cut /> },
    ...mode,
    ...figureColumns(context),
    { id: 'trigger', ...twoLineHeading('Bad-actor', 'trigger'), nowrap: true, cell: (item) => <TriggerCell item={item} /> },
    { id: 'investigation', header: 'Investigation', nowrap: true, cell: (item) => <InvestigationCell item={item} /> },
    ...(context.withStart ? [startColumn] : []),
  ];
}

/** "Approved 28 t · 4,200 USD"; "No approved loss" when the asset has no approved quantity; no value without money. */
function approvedLine(item: BadActorItemView, { report, withMoney }: BadActorColumnContext) {
  const quantity = item.quantity === null ? 'No approved loss' : <span>Approved <Quantity value={item.quantity} uom={report.uom} /></span>;
  const value = withMoney ? [<ValueCell key="value" item={item} withCurrency />] : [];
  return [<span key="quantity">{quantity}</span>, ...value];
}

/**
 * Below 640 px each row is stacked lines (rulings S11, 21.13): "#1 · CODE · Name"; the failure mode when grouped by it;
 * the approved figures with their unit and currency; incidents and unplanned downtime; the trigger and the
 * investigation; the row button last. Every fact of the wide row is kept.
 */
export function stackedColumns(context: BadActorColumnContext): Column[] {
  const { report, number, modeName } = context;
  const byMode = report.groupBy === 'failure_mode';
  return [
    {
      id: 'asset',
      header: 'Asset',
      cell: (item) => (
        <StackedCell
          testId="bad-actor-stacked"
          lines={[
            { parts: [`#${number(item.rank)}`, item.assetName ? item.assetCode ?? '' : '', <AssetLink key="asset" item={item} report={report} />].filter(Boolean), tone: 'strong' },
            { parts: byMode ? [modeName(item.failureMode)] : [], tone: 'muted' },
            { parts: approvedLine(item, context), tone: 'muted' },
            { parts: [plural(item.stops, 'incident', 'incidents'), <span key="downtime"><DurationText seconds={item.downtimeSeconds} /> unplanned</span>], tone: 'muted', keepWhole: true },
            { parts: [<TriggerCell key="trigger" item={item} />, ...(rcaStateOfTrigger(item.trigger) === 'none' ? [] : [<InvestigationCell key="investigation" item={item} />])] },
          ]}
          action={<StartCell item={item} stacked />}
        />
      ),
    },
  ];
}
