import { useId, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { useStreamRuns } from '@/api/v2/queries/plant-model';
import { useOperationTimes } from '@/features/master-data/reliability/work-orders/work-order-times';
import { DataTable } from '@/features/ux-kit/data-table';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { FormDialog } from '../components/form-dialog';
import { TableCard } from '../components/table-card';
import type { Option } from '../components/native-select';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { runsHelp } from '../model/profile-page-help';
import { streamRunColumns } from './stream-run-columns';
import { StreamRunForm } from './stream-run-form';

export interface StreamRunsPanelProps {
  unitId: string;
  refs: PlanningRefs;
  streamOptions: Option[];
  canWrite: boolean;
}

const NO_STREAM = 'Add a stream first: a run says which stream ran the product.';

/** "Record run" (primary, period writers), disabled with its reason on hover while the unit has no approved stream. */
function RecordRun({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  const reasonId = useId();
  return (
    <>
      <Button size="sm" className="whitespace-nowrap" onClick={onClick} disabled={disabled} aria-describedby={disabled ? reasonId : undefined}>
        <ActionIcon.add aria-hidden="true" />
        Record run
      </Button>
      <DisabledReason id={reasonId} reason={disabled ? NO_STREAM : null} />
    </>
  );
}

/**
 * Which product each stream ran and the lot it made (SME E6), in the full-width card "Stream runs" (page 53 ruling 8;
 * owner 14 Dec 2026: "?" and "Record run" at the right end of its head).
 * Output measured with a lot code keeps the grade of its run; a stream's capacity goes to the product it ran — both
 * computed by the server. Below 640 px the rows stack (ruling 25).
 */
export function StreamRunsPanel({ unitId, refs, streamOptions, canWrite }: StreamRunsPanelProps) {
  const [adding, setAdding] = useState(false);
  const runs = useStreamRuns(unitId);
  const times = useOperationTimes(refs.timezone);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const record = canWrite ? <RecordRun disabled={streamOptions.length === 0} onClick={() => setAdding(true)} /> : undefined;
  return (
    <TableCard title="Stream runs" help={runsHelp()} actions={record} testId="stream-runs-panel">
      <FormDialog open={adding} onOpenChange={setAdding} title="Record stream run" info="Which product a stream ran, and its lot" testId="stream-run-dialog">
        <StreamRunForm unitId={unitId} streamOptions={streamOptions} productOptions={refs.productOptions} timezone={refs.timezone} onDone={() => setAdding(false)} />
      </FormDialog>
      <DataTable
        caption="Stream runs"
        columns={streamRunColumns({ refs, times, canWrite, wide })}
        rows={runs.rows}
        getRowKey={(r) => r.id}
        pager={runs.pager}
        status={runs.status}
        empty={{ title: 'No stream runs', text: 'No stream runs: the unit is accounted as one stream over each whole period.' }}
      />
    </TableCard>
  );
}
