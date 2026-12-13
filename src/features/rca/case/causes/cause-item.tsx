import { Fragment } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useDeleteRcaCause } from '@/api/v2/queries/rca-commands';
import type { RcaCaseCauseView } from '@/api/v2/types/rca-causes';
import { Button } from '@/features/ux-kit/controls/button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { RcaErrorAlert } from '../../components/rca-error-alert';
import { useCaseWorkspace } from '../case-context';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export interface CauseItemProps {
  cause: RcaCaseCauseView;
  canWrite: boolean;
  onEdit: () => void;
}

function CauseCode({ cause }: { cause: RcaCaseCauseView }) {
  if (!cause.causeCode) return <span className="text-muted-foreground">No cause code</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1" data-testid="cause-code">
      {codeNameLabel(cause.causeCode)}
      {!cause.causeCode.active && (
        <StatusBadge tone="neutral" data-testid="cause-code-retired">
          Retired
        </StatusBadge>
      )}
    </span>
  );
}

function namesOf(ids: readonly string[], items: ReadonlyArray<{ id: string; name: string }>): string[] {
  return ids.map((id) => items.find((item) => item.id === id)?.name ?? 'a removed item');
}

/**
 * "Evidence: <item>, <item>" with each name opening its evidence item (Ask 5: one click to what justifies a cause), a
 * removed item named in words; "No supporting evidence linked" when there is none (Ask 3: a cause without evidence never
 * reads like a proven one).
 */
function CauseEvidence({ ids }: { ids: readonly string[] }) {
  const { rca, basePath } = useCaseWorkspace();
  const { search, state } = useLocation();
  if (ids.length === 0) return <p className="text-muted-foreground" data-testid="cause-no-evidence">No supporting evidence linked</p>;
  return (
    <p className="text-muted-foreground" data-testid="cause-evidence-links">
      Evidence:{' '}
      {ids.map((id, at) => {
        const item = rca.evidence.find((entry) => entry.id === id);
        return (
          <Fragment key={id}>
            {at > 0 && ', '}
            {item ? (
              <Link className="text-primary underline-offset-4 hover:underline" to={{ pathname: `${basePath}/evidence/${encodeURIComponent(id)}`, search }} state={state}>
                {item.title}
              </Link>
            ) : (
              'a removed item'
            )}
          </Fragment>
        );
      })}
    </p>
  );
}

/** Item 7: one cause — statement, code (a retired code marked, neutral), its evidence (linked) and nodes, edit and delete. */
export function CauseItem({ cause, canWrite, onEdit }: CauseItemProps) {
  const { rca } = useCaseWorkspace();
  const remove = useDeleteRcaCause();
  const nodes = namesOf(cause.nodeIds, rca.logicTree.map((node) => ({ id: node.id, name: node.label })));
  return (
    <li className="space-y-1 p-3 text-sm" data-testid="cause-item">
      <p className="whitespace-pre-wrap font-medium">{cause.statement}</p>
      <CauseCode cause={cause} />
      <CauseEvidence ids={cause.evidenceIds} />
      {nodes.length > 0 && <p className="text-muted-foreground">Logic-tree nodes: {nodes.join(', ')}</p>}
      {remove.error ? <RcaErrorAlert error={remove.error} /> : null}
      {canWrite && (
        <div className="flex flex-wrap gap-2 pt-1">
          <Button size="sm" variant="outline" onClick={onEdit} data-testid="edit-cause">
            Edit
          </Button>
          <ConfirmDialog
            trigger={<Button size="sm" variant="outline" data-testid="delete-cause">Delete</Button>}
            title="Delete this cause?"
            description="It is removed from the investigation; the change is kept in the history."
            confirmLabel="Delete cause"
            destructive
            busy={remove.isPending}
            onConfirm={() => remove.submit(cause).catch(() => null)}
          />
        </div>
      )}
    </li>
  );
}
