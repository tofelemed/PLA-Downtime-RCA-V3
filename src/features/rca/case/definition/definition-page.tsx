import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { TEAM_LOCKED_STATUSES } from '../../model/case-workflow';
import { buildDefinitionPatch } from '../../model/rca-form';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { CaseSubPageFrame } from '../case-sub-page-frame';
import { CaseCard } from '../components/case-card';
import { DefinitionFields } from '../overview/definition-fields';
import { TeamEditor } from '../overview/team-editor';
import { useCasePatch } from '../use-case-patch';
import { DefinitionDraftNotice } from './definition-draft-notice';
import { useDefinitionDraft, type DefinitionEditorDraft } from './use-definition-draft';

interface HeaderActionsProps {
  draft: DefinitionEditorDraft;
  pending: boolean;
  onSave: () => void;
  onDiscard: () => void;
}

/** Cancel (grey: back to Overview, asking first when there are changes) and Save (primary), top right (owner P03 D16). */
function HeaderActions({ draft, pending, onSave, onDiscard }: HeaderActionsProps) {
  const { basePath } = useCaseWorkspace();
  const { search } = useLocation();
  const navigate = useNavigate();
  const overview = `${basePath}${search}`;
  const cancel = draft.dirty ? (
    <ConfirmDialog
      trigger={<Button variant="secondary" disabled={pending} data-testid="cancel-definition">Cancel</Button>}
      title="Discard your changes?"
      description="The problem and team go back to the saved investigation."
      confirmLabel="Discard changes"
      cancelLabel="Keep editing"
      destructive
      onConfirm={() => { onDiscard(); navigate(overview); }}
    />
  ) : (
    <Button asChild variant="secondary" data-testid="cancel-definition">
      <Link to={overview}>Cancel</Link>
    </Button>
  );
  return (
    <>
      {cancel}
      <Button disabled={!draft.editable || !draft.dirty || draft.form.title.trim() === '' || pending} onClick={onSave} data-testid="save-case">
        Save
      </Button>
    </>
  );
}

/**
 * `/rca/:caseId/definition`, "Edit problem" (owner P03 D16): a sub page of the investigation — "<investigation> › Edit
 * problem", the label row, Cancel and Save top right — with the draft notes, the problem fields and the team. It uses the
 * original scalar command; status remains a workflow move in the workspace header.
 */
export function DefinitionPage() {
  const { rca, readOnly } = useCaseWorkspace();
  const { timezone } = useRcaFormat();
  const patch = useCasePatch();
  const draft = useDefinitionDraft(rca, timezone, !readOnly);
  const [saved, setSaved] = useState(false);
  const teamLocked = TEAM_LOCKED_STATUSES.includes(rca.status ?? '');
  const change: typeof draft.change = (next) => { setSaved(false); draft.change(next); };
  const discard = () => { draft.reset(); patch.reset(); setSaved(false); };
  const save = async () => {
    const result = await patch.save(buildDefinitionPatch(draft.form, draft.timezone), draft.rowVersion).catch(() => null);
    if (result) { draft.reset(result); setSaved(true); }
  };
  const actions = readOnly ? undefined : <HeaderActions draft={draft} pending={patch.isPending} onSave={() => void save()} onDiscard={discard} />;
  const savedBadge = saved ? <StatusBadge tone="success" role="status" data-testid="definition-saved">Saved</StatusBadge> : undefined;
  return (
    <CaseSubPageFrame title="Edit problem" actions={actions} titleAside={savedBadge} testId="case-definition-page">
      <DefinitionDraftNotice draft={draft} />
      {patch.error && <FriendlyErrorAlert error={patch.error} />}
      <CaseCard title="Problem">
        <DefinitionFields form={draft.form} onChange={change} readOnly={!draft.editable} disabled={patch.isPending} />
      </CaseCard>
      <CaseCard title="Team">
        <TeamEditor value={draft.form} onChange={change} readOnly={!draft.editable || teamLocked} disabled={patch.isPending} />
      </CaseCard>
    </CaseSubPageFrame>
  );
}
