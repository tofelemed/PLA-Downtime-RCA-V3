import type { ReactNode } from 'react';
import type { OperationKind, WorkOrderOperationView } from '@/api/v2/types/reliability';
import { StackedCell, type DataTableColumn, type StackedLine } from '@/features/ux-kit/data-table';
import type { AssetParts } from '../shared/use-asset-lookup';
import { OperationNumbers, StopCell, StopState, WaitedFor, WaitingCell, WorkOrderNumber } from './work-order-cells';
import { STILL_RUNNING, type OperationTimes } from './work-order-times';

type Column = DataTableColumn<WorkOrderOperationView>;

const OPERATION_KIND_LABELS: Readonly<Record<OperationKind, string>> = {
  diagnosis: 'Diagnosis',
  repair: 'Repair',
  test: 'Functional test',
  other: 'Other (not counted)',
};

export interface WorkOrderColumnContext {
  times: OperationTimes;
  /** "Name · CODE", "—" without an asset, "Asset not in the active list" for a retired one (stacked rows) */
  assetLabel: (id: string | null) => string;
  /** the asset's code and name for their own cells (wide rows) */
  assetParts: (id: string | null) => AssetParts;
  /** false on the stop's own page: no Stop column or action, a link to the same page (QA L13) */
  withStop: boolean;
  /** false when every loaded row has the same source (owner 15 Dec 2026): a column that never varies says nothing */
  withSource: boolean;
}

/**
 * From 640 px (owner 14 Dec 2026, the shared table): one value per cell — work order, operation, the CMMS text, kind,
 * asset code and name, actual start and end, waiting and its reason, whether a stop is linked, the source; the stop's
 * own page drops Stop. A linked row opens its stop's Repair tab, the work-order number being the keyboard path.
 */
function wideColumns({ times, assetParts, withStop, withSource }: WorkOrderColumnContext): Column[] {
  const columns: Column[] = [
    { id: 'wo', header: 'Work order', cell: (o) => <WorkOrderNumber operation={o} linked={withStop} /> },
    { id: 'op', header: 'Operation', cell: (o) => <span className="whitespace-nowrap font-mono">{o.operationId}</span> },
    { id: 'description', header: 'Description', cell: (o) => o.description ?? '—' },
    { id: 'kind', header: 'Kind', cell: (o) => OPERATION_KIND_LABELS[o.kind], nowrap: true },
    { id: 'code', header: 'Code', cell: (o) => assetParts(o.assetId).code, nowrap: true },
    { id: 'asset', header: 'Asset', cell: (o) => assetParts(o.assetId).name },
    { id: 'start', header: 'Actual start', cell: (o) => times.at(o.startedAt), nowrap: true },
    { id: 'end', header: 'Actual end', cell: (o) => (o.endedAt ? times.at(o.endedAt) : STILL_RUNNING), nowrap: true },
    { id: 'waiting', header: 'Waiting', cell: (o) => <WaitingCell operation={o} />, nowrap: true },
    { id: 'reason', header: 'Waiting reason', cell: (o) => o.waitingReason ?? '—' },
    { id: 'stop', header: 'Stop', cell: (o) => <StopState operation={o} />, nowrap: true },
    { id: 'source', header: 'Source', cell: (o) => o.source, nowrap: true },
  ];
  const dropped = new Set([...(withStop ? [] : ['stop']), ...(withSource ? [] : ['source'])]);
  return columns.filter((column) => !dropped.has(column.id));
}

/** "Waiting 45 min", then its reason; nothing without waiting (a bare "—" says nothing without its heading). */
function waitingParts(operation: WorkOrderOperationView): ReactNode[] {
  if (operation.waitingSeconds <= 0) return [];
  const waited = <WaitedFor key="waiting" operation={operation} />;
  return operation.waitingReason ? [waited, operation.waitingReason] : [waited];
}

/**
 * Below 640 px one stacked row per operation (ruling 13): numbers and kind; the CMMS text; the asset; start – end (the
 * end's day only when it differs) or "Still running"; waiting and the source; the stop link last. Every fact kept.
 */
function stackedLines(operation: WorkOrderOperationView, { times, assetLabel, withSource }: WorkOrderColumnContext): StackedLine[] {
  return [
    { parts: [<OperationNumbers key="numbers" operation={operation} strong />, OPERATION_KIND_LABELS[operation.kind]] },
    { parts: operation.description ? [operation.description] : [], tone: 'muted' },
    { parts: operation.assetId ? [assetLabel(operation.assetId)] : [] },
    { parts: [times.span(operation.startedAt, operation.endedAt)], keepWhole: true },
    { parts: [...waitingParts(operation), ...(withSource ? [operation.source] : [])], tone: 'muted' },
  ];
}

function stackedColumns(context: WorkOrderColumnContext): Column[] {
  const action = (o: WorkOrderOperationView) => (context.withStop ? <StopCell operation={o} /> : undefined);
  return [{ id: 'wo', header: 'Work order', cell: (o) => <StackedCell testId="work-order-stacked" lines={stackedLines(o, context)} action={action(o)} /> }];
}

/** The operation columns: the wide table from 640 px, one stacked column below (the stop's Repair tab shares them). */
export function workOrderColumns(context: WorkOrderColumnContext, wide: boolean): Column[] {
  return wide ? wideColumns(context) : stackedColumns(context);
}
