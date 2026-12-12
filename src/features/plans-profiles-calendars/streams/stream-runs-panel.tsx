import { useId, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { useStreamRuns } from '@/api/v2/queries/plant-model';
import { useOperationTimes } from '@/features/master-data/reliability/work-orders/work-order-times';
import { DataTable } from '@/features/ux-kit/data-table';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { FormDialog } from '../components/form-dialog';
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

/** "Record run" (primary, period writers), disabled with its reason after it while the unit has no approved stream. */
function RecordRun({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  const reasonId = useId();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button size="sm" className="whitespace-nowrap" onClick={onClick} disabled={disabled} aria-describedby={disabled ? reasonId : undefined}>
        <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
        Record run
      </Button>
      <DisabledReason id={reasonId} reason={disabled ? NO_STREAM : null} />
    </span>
  );
}

/**
 * Which product each stream ran and the lot it made (SME E6), in the framed card "Stream runs" (page 53 ruling 8).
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
    <Section framed title="Stream runs" actions={record} help={runsHelp()} attributes={{ 'data-testid': 'stream-runs-panel' }}>
      <FormDialog open={adding} onOpenChange={setAdding} title="Record stream run" info="Which product a stream ran, and the lot it made." testId="stream-run-dialog">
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
    </Section>
  );
}
