import { Button } from '@/features/ux-kit/controls/button';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { ActionIcon } from '@/lib/icons';
import type { RcaTemplateView } from '../api/master-data-types';
import { RCA_TEMPLATES } from '../api/record-resource';
import { useRecordDetail } from '../api/use-record-queries';
import { LifecycleActions } from '../components/lifecycle-actions';
import { RecordStatusBadge } from '../components/record-status-badge';
import type { RecordListLink } from '../hooks/record-save-result';
import { RecordPending } from '../plant-equipment/record-pending';
import { useEditingToggle } from '../plant-equipment/use-editing-toggle';
import { LogicTreeEditor } from './logic-tree-editor';
import { RcaLibraryRecordPage } from './rca-library-layout';
import { TemplateEditor } from './template-editor';
import { TemplateFacts } from './template-facts';
import { useRcaLibraryAccess } from './use-rca-library-access';

const PAGE_NAME = 'RCA template';

/** The Details card's one "!": why the template cannot be changed here. */
function noticeOf(template: RcaTemplateView, canWrite: boolean): string | null {
  if (!canWrite) return 'Your roles in this plant read the RCA library; master-data writers change it.';
  return template.isActive ? null : 'Retired: restore the template to change it.';
}

/** The facts: Details as label + value rows, the logic tree read-only (descriptions and notes under each node). */
function TemplateView({ template, canWrite }: { template: RcaTemplateView; canWrite: boolean }) {
  const notice = noticeOf(template, canWrite);
  return (
    <div className="space-y-4">
      <Section framed title="Details" actions={notice ? <WarnGlyph text={notice} testId="template-notice" /> : undefined} attributes={{ 'data-testid': 'template-details-card' }}>
        <TemplateFacts template={template} />
      </Section>
      <Section framed title="Logic tree" attributes={{ 'data-testid': 'template-tree-card' }}>
        <LogicTreeEditor tree={template.logicTree} onChange={() => undefined} editable={false} />
      </Section>
    </div>
  );
}

/** Retire / Restore (grey) and Edit (primary, while the facts show), top right, for master-data writers. */
function TemplateActions({ template, editing, onEdit }: { template: RcaTemplateView; editing: boolean; onEdit: () => void }) {
  return (
    <>
      <LifecycleActions
        source={RCA_TEMPLATES}
        id={template.id}
        retired={!template.isActive}
        kind="template"
        name={template.name}
        retireNote="Investigations that used it keep it; new investigations can no longer start from it."
      />
      {template.isActive && !editing && (
        <Button type="button" onClick={onEdit} data-testid="template-edit">
          <ActionIcon.edit aria-hidden="true" />
          Edit
        </Button>
      )}
    </>
  );
}

/**
 * `/master-data/rca/templates/:templateId` (owner 14 Dec 2026): "RCA library › <template>" with its status, Retire /
 * Restore and Edit top right; Details as label + value rows and the logic tree; Edit turns both cards into one form.
 */
export function TemplateRecord({ templateId, back, parent }: { templateId: string; back: RecordListLink; parent: RecordListLink }) {
  const { alsoAllowed, canWrite } = useRcaLibraryAccess();
  const query = useRecordDetail<RcaTemplateView>(RCA_TEMPLATES, templateId);
  const template = query.data ?? null;
  const { editing, start, stop } = useEditingToggle(template?.id);
  const actions = template && canWrite ? <TemplateActions template={template} editing={editing} onEdit={start} /> : undefined;
  const badge = template ? <RecordStatusBadge retired={!template.isActive} /> : undefined;
  const body = editing && template ? <TemplateEditor key={template.id} template={template} back={back} onDone={stop} /> : template ? <TemplateView template={template} canWrite={canWrite} /> : <RecordPending query={query} />;
  return (
    <RcaLibraryRecordPage title={template?.name ?? PAGE_NAME} parent={parent} tabTitle={template ? `${template.name} · ${PAGE_NAME}` : PAGE_NAME} titleAside={badge} actions={actions} alsoAllowed={alsoAllowed}>
      {body}
    </RcaLibraryRecordPage>
  );
}
