import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { useBufferLevels } from '@/api/v2/queries/plant-model';
import type { BufferLevelView } from '@/api/v2/types/plant-model';
import type { PlanningRefs } from '@/features/plans-profiles-calendars/hooks/use-planning-refs';
import { DataTable } from '@/features/ux-kit/data-table';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { useOperationTimes } from '../reliability/work-orders/work-order-times';
import { BufferLevelDialog } from './buffer-level-dialog';
import { bufferLevelColumns } from './buffer-level-columns';
import type { BufferOption } from './plant-flow-form-model';
import { levelsHelp } from './plant-flow-help';

export interface BufferLevelsSectionProps {
  refs: PlanningRefs;
  /** approved routes with a buffer, with their inventory unit */
  bufferOptions: BufferOption[];
  /** the buffer's name from the approved routes (page 48 ruling 19); none by default */
  bufferNameOf?: (level: BufferLevelView) => string | null;
  canWrite: boolean;
}

const REASON_ID = 'buffer-level-new-reason';
const noName = () => null;

/** "Record buffer level" for period writers, disabled with its reason while no approved route has a buffer. */
function RecordAction({ disabledReason, onOpen }: { disabledReason: string | null; onOpen: () => void }) {
  return (
    <>
      <DisabledReason id={REASON_ID} reason={disabledReason} />
      <Button type="button" onClick={onOpen} disabled={disabledReason !== null} aria-describedby={disabledReason ? REASON_ID : undefined} data-testid="buffer-level-new">
        <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
        Record buffer level
      </Button>
    </>
  );
}

/**
 * Recorded buffer levels, newest first (page 48 rulings 19–20): a framed card with "Record buffer level" and its help in
 * the head; the buffer named with its units; the source in words. Below 640 px each level stacks.
 */
export function BufferLevelsSection({ refs, bufferOptions, bufferNameOf = noName, canWrite }: BufferLevelsSectionProps) {
  const levels = useBufferLevels();
  const [recording, setRecording] = useState(false);
  const times = useOperationTimes(refs.timezone);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const noBuffer = bufferOptions.length === 0 ? 'Approve a route with a buffer first.' : null;
  // the dialog converts typed plant-local times: it opens once the plant zone is known (1.9 review fix 10)
  const reason = refs.loading ? 'Loading the plant time zone…' : noBuffer;
  const action = canWrite ? <RecordAction disabledReason={reason} onOpen={() => setRecording(true)} /> : undefined;
  return (
    <Section framed title="Buffer levels" actions={action} help={levelsHelp()} attributes={{ 'data-testid': 'buffer-levels-card' }}>
      <DataTable
        caption="Buffer levels"
        columns={bufferLevelColumns({ times, unitName: (id) => refs.unitName(id), bufferNameOf }, wide)}
        rows={levels.rows}
        getRowKey={(l) => l.id}
        pager={levels.pager}
        status={levels.status}
        empty={{ title: 'No levels recorded', text: 'The configured usable inventory of each buffer applies.' }}
      />
      {recording && <BufferLevelDialog bufferOptions={bufferOptions} timezone={refs.timezone} onClose={() => setRecording(false)} />}
    </Section>
  );
}
