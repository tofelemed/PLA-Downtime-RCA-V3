import type { ReactNode } from 'react';
import type { OperationKind, WorkOrderOperationView } from '@/api/v2/types/reliability';
import { StackedCell, type DataTableColumn, type StackedLine } from '@/features/ux-kit/data-table';
import { OperationNumbers, StopCell, WaitedFor, WaitingCell, WorkOrderCell } from './work-order-cells';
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
  /** "Name · CODE", "—" without an asset, "Asset not in the active list" for a retired one */
  assetLabel: (id: string | null) => string;
  /** false on the stop's own page: no Stop column or action, a link to the same page (QA L13) */
  withStop: boolean;
}

/** From 640 px: today's eight columns in today's order (page 26 ruling 8); the stop's own page drops Stop. */
function wideColumns({ times, assetLabel, withStop }: WorkOrderColumnContext): Column[] {
  const columns: Column[] = [
    { id: 'wo', header: 'Work order', cell: (o) => <WorkOrderCell operation={o} /> },
    { id: 'kind', header: 'Kind', cell: (o) => OPERATION_KIND_LABELS[o.kind] },
    { id: 'asset', header: 'Asset', cell: (o) => assetLabel(o.assetId) },
    { id: 'start', header: 'Actual start', cell: (o) => times.at(o.startedAt), nowrap: true },
    { id: 'end', header: 'Actual end', cell: (o) => (o.endedAt ? times.at(o.endedAt) : STILL_RUNNING), nowrap: true },
    { id: 'waiting', header: 'Waiting', cell: (o) => <WaitingCell operation={o} /> },
    { id: 'stop', header: 'Stop', cell: (o) => <StopCell operation={o} words="Open" />, nowrap: true },
    { id: 'source', header: 'Source', cell: (o) => o.source },
  ];
  return withStop ? columns : columns.filter((column) => column.id !== 'stop');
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
function stackedLines(operation: WorkOrderOperationView, { times, assetLabel }: WorkOrderColumnContext): StackedLine[] {
  return [
    { parts: [<OperationNumbers key="numbers" operation={operation} strong />, OPERATION_KIND_LABELS[operation.kind]] },
    { parts: operation.description ? [operation.description] : [], tone: 'muted' },
    { parts: operation.assetId ? [assetLabel(operation.assetId)] : [] },
    { parts: [times.span(operation.startedAt, operation.endedAt)], keepWhole: true },
    { parts: [...waitingParts(operation), operation.source], tone: 'muted' },
  ];
}

function stackedColumns(context: WorkOrderColumnContext): Column[] {
  const action = (o: WorkOrderOperationView) => (context.withStop ? <StopCell operation={o} words="Open the stop" /> : undefined);
  return [{ id: 'wo', header: 'Work order', cell: (o) => <StackedCell testId="work-order-stacked" lines={stackedLines(o, context)} action={action(o)} /> }];
}

/** The operation columns: the wide table from 640 px, one stacked column below (the stop's Repair tab shares them). */
export function workOrderColumns(context: WorkOrderColumnContext, wide: boolean): Column[] {
  return wide ? wideColumns(context) : stackedColumns(context);
}
