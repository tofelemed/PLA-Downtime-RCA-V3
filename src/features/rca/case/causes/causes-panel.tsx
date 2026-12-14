import { useId, useMemo, useState } from 'react';
import { useRcaCauses } from '@/api/v2/queries/rca-cases';
import type { RcaCaseCauseView } from '@/api/v2/types/rca-causes';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useScrollToHash } from '@/features/ux-kit/use-scroll-to-hash';
import { StatusIcon } from '@/lib/icons';
import { CAUSES_ANCHOR, causesLocked, groupCauses } from '../../model/cause-form';
import { useCaseWorkspace } from '../case-context';
import { causeColumns } from './cause-columns';
import { CauseDialog } from './cause-dialog';
import { CAUSES_LOCKED_REASON } from './causes-help';

/** `new` = adding a cause; a cause = editing it; null = no dialog. */
type Editing = 'new' | RcaCaseCauseView | null;

/**
 * "Locked" beside the title once closure is requested (ruling 31; invariant 14 "locks say why"): a neutral badge with
 * the lock glyph, focusable so keyboard users reach the reason a pointer gets on hover.
 */
function LockedBadge() {
  const reasonId = useId();
  return (
    <>
      <StatusBadge tone="neutral" icon={StatusIcon.locked} tabIndex={0} title={CAUSES_LOCKED_REASON} aria-describedby={reasonId} data-testid="causes-locked">
        Locked
      </StatusBadge>
      <span id={reasonId} className="sr-only">
        {CAUSES_LOCKED_REASON}
      </span>
    </>
  );
}

/**
 * The typed causes of the investigation (P03 §8 item 24, D10, D12, D13): a table — Kind · Cause · Cause code (its name)
 * · Evidence ("Not supported by evidence" from the server) · Logic-tree nodes — root causes first. Writers add a cause
 * and open one in a dialog by its row until closure is requested ("Locked"). No "?".
 */
export function CausesPanel() {
  const { rca, readOnly } = useCaseWorkspace();
  const causes = useRcaCauses(rca.id);
  const [editing, setEditing] = useState<Editing>(null);
  const locked = causesLocked(rca.status);
  const canWrite = !readOnly && !locked;
  useScrollToHash(!causes.isLoading);
  const rows = useMemo(() => groupCauses(causes.data ?? []).flatMap((group) => group.causes), [causes.data]);
  const columns = useMemo(() => causeColumns({ evidence: rca.evidence, nodes: rca.logicTree }), [rca.evidence, rca.logicTree]);
  const add = canWrite ? (
    <Button size="sm" onClick={() => setEditing('new')} data-testid="add-cause">
      Add cause
    </Button>
  ) : undefined;
  return (
    <Section framed id={CAUSES_ANCHOR} className="scroll-mt-24" title="Causes" titleAside={locked ? <LockedBadge /> : undefined} actions={add} attributes={{ 'data-testid': 'causes-card' }}>
      <div data-testid="causes-panel">
        <DataTable
          caption="Causes of the investigation"
          columns={columns}
          rows={rows}
          getRowKey={(cause) => cause.id}
          status={{ isLoading: causes.isLoading, isError: causes.isError, error: causes.error, onRetry: () => void causes.refetch() }}
          empty={{ text: 'No causes recorded yet.' }}
          onRowClick={canWrite ? (cause: RcaCaseCauseView) => setEditing(cause) : undefined}
          rowLabel={canWrite ? (cause) => `Edit cause ${cause.statement}` : undefined}
        />
      </div>
      {editing && <CauseDialog key={editing === 'new' ? 'new' : editing.id} cause={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </Section>
  );
}
