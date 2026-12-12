import { useId, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import type { RcaEvidenceItem } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { useAuth } from '@/contexts/AuthContext';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useRcaFormat } from '../../use-rca-format';
import { EMPTY_EVIDENCE_FORM, evidenceFormOf, evidenceItemOf, type EvidenceForm } from '../../model/evidence-form';
import { newItemId } from '../../model/rca-form';
import { useCaseWorkspace } from '../case-context';
import { useCasePatch } from '../use-case-patch';
import { AttachmentsField } from './attachments-field';
import { CaseCard } from '../components/case-card';
import { EvidenceClassificationFields, EvidenceDetailsFields, EvidenceTaskFields, TITLE_REQUIRED } from './evidence-fields';
import { FormFooter } from '../components/form-controls';
import { SeriesFields } from './series-fields';

function useEvidenceSave(existing: RcaEvidenceItem | undefined) {
  const { rca, basePath } = useCaseWorkspace();
  const { session } = useAuth();
  const navigate = useNavigate();
  const patch = useCasePatch();
  const save = async (form: EvidenceForm) => {
    const base = existing ?? {
      id: newItemId('ev', rca.evidence),
      collectedAt: new Date().toISOString(),
      collectedBy: session?.user.id ?? null,
      nodeIds: [],
      verifiedBy: null,
      verifiedAt: null,
    };
    const item = evidenceItemOf(form, base);
    const evidence = existing ? rca.evidence.map((entry) => (entry.id === existing.id ? item : entry)) : [...rca.evidence, item];
    const result = await patch.save({ evidence }).catch(() => null);
    if (result) navigate(`${basePath}/evidence/${encodeURIComponent(item.id)}`, { replace: true });
  };
  return { save, error: patch.error, isPending: patch.isPending };
}

/** Why Save is disabled (ruling 22): a title first, then the uploads; null while saving or when it can save. */
function saveBlockedReason(form: EvidenceForm, uploading: boolean): string | null {
  if (form.title.trim() === '') return TITLE_REQUIRED;
  return uploading ? 'Files are still uploading.' : null;
}

interface EvidenceFormFooterProps {
  saveLabel: string;
  /** why Save is disabled, said beside it (H-5) */
  blocked: string | null;
  pending: boolean;
  onCancel: () => void;
}

/** Cancel and Save; a disabled Save says why beside it, for sight and for assistive technology. */
function EvidenceFormFooter({ saveLabel, blocked, pending, onCancel }: EvidenceFormFooterProps) {
  const reasonId = useId();
  return (
    <FormFooter>
      <DisabledReason id={reasonId} reason={blocked} />
      <Button type="button" size="sm" variant="outline" onClick={onCancel}>
        Cancel
      </Button>
      <Button
        type="submit"
        size="sm"
        disabled={blocked !== null || pending}
        aria-describedby={blocked ? reasonId : undefined}
        title={blocked ?? undefined}
        data-testid="save-evidence"
      >
        {saveLabel}
      </Button>
    </FormFooter>
  );
}

/** Where Cancel goes: the item being edited, else the list. */
const backPath = (basePath: string, existing: RcaEvidenceItem | undefined) =>
  existing ? `${basePath}/evidence/${encodeURIComponent(existing.id)}` : `${basePath}/evidence`;

/**
 * `/rca/:caseId/evidence/new` and `…/:evidenceId/edit` (page 19 ruling 22): the evidence form in titled parts — Details,
 * Time series (when chosen), Classification, Evidence request, Files — with the unsaved-changes guard; a disabled Save
 * says why beside it.
 */
export function EvidenceFormPage() {
  const { rca, readOnly, basePath } = useCaseWorkspace();
  const { timezone } = useRcaFormat();
  const { evidenceId } = useParams();
  const navigate = useNavigate();
  const existing = evidenceId ? rca.evidence.find((entry) => entry.id === evidenceId) : undefined;
  const [initial] = useState<EvidenceForm>(() => (existing ? evidenceFormOf(existing, timezone) : EMPTY_EVIDENCE_FORM));
  const [form, setForm] = useState<EvidenceForm>(initial);
  const [busy, setBusy] = useState(false);
  const [titleTouched, setTitleTouched] = useState(false);
  const saving = useEvidenceSave(existing);
  useUnsavedChangesGuard(JSON.stringify(form) !== JSON.stringify(initial));
  if (readOnly || (evidenceId && !existing)) return <Navigate to={`${basePath}/evidence`} replace />;
  const change = (patch: Partial<EvidenceForm>) => setForm((current) => ({ ...current, ...patch }));
  const cancel = () => navigate(backPath(basePath, existing));
  return (
    <CaseCard title={existing ? `Edit evidence: ${existing.title}` : 'Add evidence'}>
      <form
        className="space-y-6"
        data-testid="evidence-form"
        onSubmit={(e) => {
          e.preventDefault();
          void saving.save(form);
        }}
      >
        <EvidenceDetailsFields form={form} onChange={change} titleTouched={titleTouched} onTitleBlur={() => setTitleTouched(true)} />
        {form.type === 'Time Series' && <SeriesFields value={form.series} onChange={(series) => change({ series })} />}
        <EvidenceClassificationFields form={form} onChange={change} />
        <EvidenceTaskFields form={form} onChange={change} />
        <AttachmentsField rcaId={rca.id} value={form.attachments} onChange={(attachments) => change({ attachments })} onBusy={setBusy} />
        {saving.error ? <FriendlyErrorAlert error={saving.error} /> : null}
        <EvidenceFormFooter saveLabel={existing ? 'Save evidence' : 'Add evidence'} blocked={saveBlockedReason(form, busy)} pending={saving.isPending} onCancel={cancel} />
      </form>
    </CaseCard>
  );
}
