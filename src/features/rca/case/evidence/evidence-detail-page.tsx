import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { RcaCaseView, RcaEvidenceItem } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { useAssetNames, useUserNames } from '@/features/ux-kit/labels';
import { EVIDENCE_REQUEST_LABELS as REQ } from '../../model/evidence-request-labels';
import { useCaseWorkspace } from '../case-context';
import { useCasePatch } from '../use-case-patch';
import { AttachmentList } from './attachment-list';
import { CaseCard } from '../components/case-card';
import { EvidenceMainFacts, EvidenceRecordFacts, EvidenceRequestFacts, SeriesFacts } from './evidence-facts';
import { SubPageHead } from '../analysis/sub-page-head';

const peopleOf = (item: RcaEvidenceItem | undefined) => (item ? [item.collectedBy, item.verifiedBy, item.taskAssigneeId] : []);

/** Labels of the logic-tree nodes and diagram events the item supports. */
function supportedNames(item: RcaEvidenceItem, rca: RcaCaseView): string {
  const labels = new Map([...rca.logicTree.map((n) => [n.id, n.label] as const), ...rca.eventDiagram.nodes.map((n) => [n.id, n.label] as const)]);
  return item.nodeIds.map((id) => labels.get(id)).filter(Boolean).join(', ');
}

/** Edit (primary) and Delete (grey, confirmed) in the sub page's head. */
function DetailActions({ item, editPath, onDelete, error }: { item: RcaEvidenceItem; editPath: string; onDelete: () => Promise<void>; error: unknown }) {
  const { search, state } = useLocation();
  return (
    <>
      <ConfirmDialog
        trigger={
          <Button variant="secondary" data-testid="delete-evidence">
            Delete
          </Button>
        }
        title="Delete this evidence?"
        description="Its file references and links to logic-tree nodes are removed too."
        confirmLabel="Delete evidence"
        destructive
        onConfirm={onDelete}
      >
        {error ? <FriendlyErrorAlert error={error} /> : null}
      </ConfirmDialog>
      <Button asChild>
        <Link to={{ pathname: editPath, search }} state={state} aria-label={`Edit evidence ${item.title}`} data-testid="edit-evidence">
          Edit
        </Link>
      </Button>
    </>
  );
}

/**
 * `/rca/:caseId/evidence/:evidenceId` (P03 D16): "<investigation> › <item>" with Edit and Delete in the head, then the
 * item's facts as bento cards — Details, Files, Time series (a historian item), Evidence request, Record. No "?".
 */
export function EvidenceDetailPage() {
  const { rca, readOnly, basePath } = useCaseWorkspace();
  const { evidenceId } = useParams();
  const navigate = useNavigate();
  const patch = useCasePatch();
  const item = rca.evidence.find((entry) => entry.id === evidenceId);
  const users = useUserNames(peopleOf(item));
  const assets = useAssetNames();
  if (!item) return <Navigate to={`${basePath}/evidence`} replace />;
  const remove = async () => {
    await patch.save({ evidence: rca.evidence.filter((entry) => entry.id !== item.id) });
    navigate(`${basePath}/evidence`, { replace: true });
  };
  const editPath = `${basePath}/evidence/${encodeURIComponent(item.id)}/edit`;
  return (
    <div className="space-y-3">
      <SubPageHead title={item.title} parentPath="/evidence" actions={readOnly ? undefined : <DetailActions item={item} editPath={editPath} onDelete={remove} error={patch.error} />} />
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="min-w-0 space-y-4 xl:col-span-2">
          <CaseCard title="Details" testId="evidence-detail-card">
            <EvidenceMainFacts item={item} assetName={assets.nameOf} supports={supportedNames(item, rca)} />
          </CaseCard>
          <CaseCard title="Files">
            <AttachmentList rcaId={rca.id} attachments={item.attachments} />
          </CaseCard>
          {item.type === 'Time Series' && (
            <CaseCard title="Time series">
              <SeriesFacts item={item} />
            </CaseCard>
          )}
        </div>
        <div className="min-w-0 space-y-4">
          <CaseCard title={REQ.section} testId="evidence-request-card">
            <EvidenceRequestFacts item={item} userName={users.nameOf} />
          </CaseCard>
          <CaseCard title="Record">
            <EvidenceRecordFacts item={item} userName={users.nameOf} />
          </CaseCard>
        </div>
      </div>
    </div>
  );
}
