import { Button } from '@/features/ux-kit/controls/button';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { ActionIcon } from '@/lib/icons';
import type { VerificationChecklistView } from '../api/master-data-types';
import { VERIFICATION_CHECKLISTS } from '../api/record-resource';
import { useRecordDetail } from '../api/use-record-queries';
import { LifecycleActions } from '../components/lifecycle-actions';
import { RecordStatusBadge } from '../components/record-status-badge';
import type { RecordListLink } from '../hooks/record-save-result';
import { RecordPending } from '../plant-equipment/record-pending';
import { useEditingToggle } from '../plant-equipment/use-editing-toggle';
import { ChecklistEditor } from './checklist-editor';
import { ChecklistFacts, ChecklistItemList } from './checklist-facts';
import { RcaLibraryRecordPage } from './rca-library-layout';
import { useRcaLibraryAccess } from './use-rca-library-access';

const PAGE_NAME = 'Verification checklist';

/** The Details card's one "!": why the checklist cannot be changed here. */
function noticeOf(checklist: VerificationChecklistView, canWrite: boolean): string | null {
  if (!canWrite) return 'Your roles in this plant read the RCA library; master-data writers change it.';
  return checklist.isActive ? null : 'Retired: restore the checklist to change it.';
}

/** The facts: Details as label + value rows and the numbered items, side by side from 1024 px. */
function ChecklistView({ checklist, canWrite }: { checklist: VerificationChecklistView; canWrite: boolean }) {
  const notice = noticeOf(checklist, canWrite);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Section framed title="Details" actions={notice ? <WarnGlyph text={notice} testId="checklist-notice" /> : undefined} attributes={{ 'data-testid': 'checklist-details-card' }}>
        <ChecklistFacts checklist={checklist} />
      </Section>
      <Section framed title="Items" attributes={{ 'data-testid': 'checklist-items-card' }}>
        <ChecklistItemList items={checklist.items} />
      </Section>
    </div>
  );
}

/** Retire / Restore (grey) and Edit (primary, while the facts show), top right, for master-data writers. */
function ChecklistActions({ checklist, editing, onEdit }: { checklist: VerificationChecklistView; editing: boolean; onEdit: () => void }) {
  return (
    <>
      <LifecycleActions source={VERIFICATION_CHECKLISTS} id={checklist.id} retired={!checklist.isActive} kind="checklist" name={checklist.name} retireNote="Templates keep naming it; it can no longer be added to a template." />
      {checklist.isActive && !editing && (
        <Button type="button" onClick={onEdit} data-testid="checklist-edit">
          <ActionIcon.edit aria-hidden="true" />
          Edit
        </Button>
      )}
    </>
  );
}

/**
 * `/master-data/rca/checklists/:checklistId` (owner 14 Dec 2026): "RCA library › <checklist>" with its status, Retire /
 * Restore and Edit top right; Details and Items as facts; Edit turns both cards into one form.
 */
export function ChecklistRecord({ checklistId, back, parent }: { checklistId: string; back: RecordListLink; parent: RecordListLink }) {
  const { alsoAllowed, canWrite } = useRcaLibraryAccess();
  const query = useRecordDetail<VerificationChecklistView>(VERIFICATION_CHECKLISTS, checklistId);
  const checklist = query.data ?? null;
  const { editing, start, stop } = useEditingToggle(checklist?.id);
  const actions = checklist && canWrite ? <ChecklistActions checklist={checklist} editing={editing} onEdit={start} /> : undefined;
  const badge = checklist ? <RecordStatusBadge retired={!checklist.isActive} /> : undefined;
  const body = editing && checklist ? <ChecklistEditor key={checklist.id} checklist={checklist} back={back} onDone={stop} /> : checklist ? <ChecklistView checklist={checklist} canWrite={canWrite} /> : <RecordPending query={query} />;
  return (
    <RcaLibraryRecordPage title={checklist?.name ?? PAGE_NAME} parent={parent} tabTitle={checklist ? `${checklist.name} · ${PAGE_NAME}` : PAGE_NAME} titleAside={badge} actions={actions} alsoAllowed={alsoAllowed}>
      {body}
    </RcaLibraryRecordPage>
  );
}
