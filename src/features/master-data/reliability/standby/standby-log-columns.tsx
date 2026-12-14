import type { StandbyRecordView } from '@/api/v2/types/reliability';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { STILL_RUNNING, type OperationTimes } from '../work-orders/work-order-times';
import { EntryStopCell, OutcomeBadge, ReferenceCell } from './standby-log-cells';
import { RECORD_KIND_LABELS } from './standby-metrics-model';
import type { StandbyAssets } from './use-standby-assets';

export interface LogColumnContext {
  times: OperationTimes;
  assets: StandbyAssets;
}

/** Below 640 px (ruling 23): asset · entry kind; start – end; the outcome and the reference; whether a stop is linked. */
function stackedEntry(record: StandbyRecordView, { times, assets }: LogColumnContext) {
  return (
    <StackedCell
      testId="log-stacked"
      lines={[
        { parts: [assets.labelOf(record.assetId), RECORD_KIND_LABELS[record.kind]] },
        { parts: [times.span(record.startedAt, record.endedAt)], keepWhole: true },
        { parts: [<OutcomeBadge key="outcome" outcome={record.outcome} />, <ReferenceCell key="ref" value={record.externalRef} />] },
        { parts: [<EntryStopCell key="stop" eventId={record.eventId} />], tone: 'muted' },
      ]}
    />
  );
}

/** The standby log (ruling 23): the asset's code and name apart, short plant dates, "Still running", outcome badges, the stop. */
export function logColumns(context: LogColumnContext, wide: boolean): DataTableColumn<StandbyRecordView>[] {
  const { times, assets } = context;
  if (!wide) return [{ id: 'entry', header: 'Log entry', cell: (r) => stackedEntry(r, context) }];
  return [
    { id: 'asset', header: 'Asset', nowrap: true, cell: (r) => assets.codeOf(r.assetId) },
    { id: 'name', header: 'Name', cell: (r) => assets.nameOf(r.assetId) },
    { id: 'kind', header: 'Entry', cell: (r) => RECORD_KIND_LABELS[r.kind] },
    { id: 'start', header: 'Start', cell: (r) => times.at(r.startedAt), nowrap: true },
    { id: 'end', header: 'End', cell: (r) => (r.endedAt ? times.at(r.endedAt) : STILL_RUNNING), nowrap: true },
    { id: 'outcome', header: 'Outcome', cell: (r) => <OutcomeBadge outcome={r.outcome} /> },
    { id: 'ref', header: 'Log reference', cell: (r) => <ReferenceCell value={r.externalRef} /> },
    { id: 'stop', header: 'Stop', cell: (r) => <EntryStopCell eventId={r.eventId} />, nowrap: true },
  ];
}
