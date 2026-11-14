import type { StandbyRecordView } from '@/api/v2/types/reliability';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { STILL_RUNNING, type OperationTimes } from '../work-orders/work-order-times';
import { EntryStopCell, OutcomeBadge, ReferenceCell } from './standby-log-cells';
import { RECORD_KIND_LABELS } from './standby-metrics-model';

export interface LogColumnContext {
  times: OperationTimes;
  assetLabel: (id: string) => string;
}

/** Below 640 px (ruling 23): asset · entry kind; start – end; the outcome and the reference; the stop on its own line. */
function stackedEntry(record: StandbyRecordView, { times, assetLabel }: LogColumnContext) {
  return (
    <StackedCell
      testId="log-stacked"
      lines={[
        { parts: [assetLabel(record.assetId), RECORD_KIND_LABELS[record.kind]], tone: 'strong' },
        { parts: [times.span(record.startedAt, record.endedAt)], keepWhole: true },
        { parts: [<OutcomeBadge key="outcome" outcome={record.outcome} />, <ReferenceCell key="ref" value={record.externalRef} />] },
      ]}
      action={<EntryStopCell record={record} words="Open the stop" />}
    />
  );
}

/** The standby log (ruling 23): today's columns with short plant dates, "Still running", outcome badges and the Stop column. */
export function logColumns(context: LogColumnContext, wide: boolean): DataTableColumn<StandbyRecordView>[] {
  const { times, assetLabel } = context;
  if (!wide) return [{ id: 'entry', header: 'Log entry', cell: (r) => stackedEntry(r, context) }];
  return [
    { id: 'asset', header: 'Asset', cell: (r) => assetLabel(r.assetId) },
    { id: 'kind', header: 'Entry', cell: (r) => RECORD_KIND_LABELS[r.kind] },
    { id: 'start', header: 'Start', cell: (r) => times.at(r.startedAt), nowrap: true },
    { id: 'end', header: 'End', cell: (r) => (r.endedAt ? times.at(r.endedAt) : STILL_RUNNING), nowrap: true },
    { id: 'outcome', header: 'Outcome', cell: (r) => <OutcomeBadge outcome={r.outcome} /> },
    { id: 'ref', header: 'Log reference', cell: (r) => <ReferenceCell value={r.externalRef} /> },
    { id: 'stop', header: 'Stop', cell: (r) => <EntryStopCell record={r} words="Open" />, nowrap: true },
  ];
}
