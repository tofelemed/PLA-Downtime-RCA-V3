import { useParams } from 'react-router-dom';
import { DataState } from '@/features/ux-kit/data-state';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import type { VerificationChecklistView } from '../api/master-data-types';
import { VERIFICATION_CHECKLISTS } from '../api/record-resource';
import { useRecordDetail } from '../api/use-record-queries';
import { LifecycleActions } from '../components/lifecycle-actions';
import { MasterDataLayout } from '../components/master-data-layout';
import { RecordStatusBadge } from '../components/record-status-badge';
import { ChecklistEditor } from './checklist-editor';
import { useRcaLibraryAccess } from './use-rca-library-access';

const TITLE = 'Verification checklist';

/**
 * `/master-data/rca/checklists/new` and `/master-data/rca/checklists/:checklistId` (page 54): the eyebrow and the title,
 * no back link (the tab row and Cancel lead back); the Details card holds the status and Retire / Restore.
 */
export function ChecklistDetailPage() {
  const { checklistId } = useParams<{ checklistId: string }>();
  const { alsoAllowed, canWrite } = useRcaLibraryAccess();
  const query = useRecordDetail<VerificationChecklistView>(VERIFICATION_CHECKLISTS, checklistId ?? null);
  const checklist = query.data ?? null;
  if (!checklistId) {
    return (
      <MasterDataLayout title="New verification checklist" eyebrow="Configuration" alsoAllowed={alsoAllowed}>
        <ChecklistEditor checklist={null} canWrite={canWrite} />
      </MasterDataLayout>
    );
  }
  if (!checklist) {
    return (
      <MasterDataLayout title={TITLE} eyebrow="Configuration" alsoAllowed={alsoAllowed}>
        {query.isError ? <FriendlyErrorAlert error={query.error} onRetry={() => void query.refetch()} /> : <DataState state="loading" />}
      </MasterDataLayout>
    );
  }
  const head = (
    <>
      <RecordStatusBadge retired={!checklist.isActive} />
      {canWrite && (
        <LifecycleActions source={VERIFICATION_CHECKLISTS} id={checklist.id} retired={!checklist.isActive} kind="checklist" name={checklist.name} retireNote="Templates keep naming it; it can no longer be added to a template." />
      )}
    </>
  );
  return (
    <MasterDataLayout title={TITLE} eyebrow="Configuration" alsoAllowed={alsoAllowed} documentTitle={`${checklist.name} · ${TITLE}`}>
      <ChecklistEditor key={checklist.id} checklist={checklist} canWrite={canWrite} detailsHead={head} />
    </MasterDataLayout>
  );
}
