import { useId, useMemo, useState } from 'react';
import { useDeleteRcaCause } from '@/api/v2/queries/rca-commands';
import type { RcaCaseCauseView } from '@/api/v2/types/rca-causes';
import { RCA_CAUSE_KINDS } from '@/api/v2/types/rca-causes';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { RCA_CAUSE_KIND_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { RcaErrorAlert } from '../../components/rca-error-alert';
import { asCauseKind, buildCausePatch, CAUSE_STATEMENT_MAX, causeFormOf, causeFormValid, EMPTY_CAUSE_FORM, toggleId, type CauseForm } from '../../model/cause-form';
import { useCaseWorkspace } from '../case-context';
import { CauseCodeSelect } from './cause-code-select';
import { CauseLinkChecklist } from './cause-link-checklist';
import { useCauseSave } from './use-cause-save';

const NO_STATEMENT = 'Write the cause statement.';
const NO_CHANGE = 'Nothing changed.';

function useCaseLinkOptions() {
  const { rca } = useCaseWorkspace();
  return useMemo(
    () => ({
      evidence: rca.evidence.map((item) => ({ id: item.id, label: item.title })),
      nodes: rca.logicTree.map((node) => ({ id: node.id, label: node.label })),
    }),
    [rca.evidence, rca.logicTree],
  );
}

/** Kind, cause code (names only), statement, and the evidence items / logic-tree nodes behind the cause. */
function CauseFields({ form, set, cause }: { form: CauseForm; set: (patch: Partial<CauseForm>) => void; cause?: RcaCaseCauseView }) {
  const options = useCaseLinkOptions();
  const prefix = `cause-${cause?.id ?? 'new'}`;
  return (
    <div className="grid min-w-0 gap-3 md:grid-cols-2" data-testid="cause-editor">
      <FormField id={`${prefix}-kind`} label="Kind">
        <select id={`${prefix}-kind`} className={FORM_SELECT_CLASS} value={form.kind} onChange={(e) => set({ kind: asCauseKind(e.target.value) })}>
          {RCA_CAUSE_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {RCA_CAUSE_KIND_LABELS[kind]}
            </option>
          ))}
        </select>
      </FormField>
      <CauseCodeSelect id={`${prefix}-code`} value={form.causeCodeId} assigned={cause ?? null} onChange={(causeCodeId) => set({ causeCodeId })} />
      <FormField id={`${prefix}-statement`} label="Statement" required className="md:col-span-2">
        <Textarea id={`${prefix}-statement`} value={form.statement} maxLength={CAUSE_STATEMENT_MAX} onChange={(e) => set({ statement: e.target.value })} />
      </FormField>
      <CauseLinkChecklist legend="Supporting evidence" options={options.evidence} selected={form.evidenceIds} testId="cause-evidence" onToggle={(id) => set({ evidenceIds: toggleId(form.evidenceIds, id, options.evidence.map((o) => o.id)) })} />
      <CauseLinkChecklist legend="Logic-tree nodes" options={options.nodes} selected={form.nodeIds} testId="cause-nodes" onToggle={(id) => set({ nodeIds: toggleId(form.nodeIds, id, options.nodes.map((o) => o.id)) })} />
    </div>
  );
}

/** "Delete…" of an existing cause, confirmed; the dialog closes once it is gone. */
function DeleteCause({ cause, onDeleted }: { cause: RcaCaseCauseView; onDeleted: () => void }) {
  const remove = useDeleteRcaCause();
  return (
    <ConfirmDialog
      trigger={
        <Button type="button" variant="secondary" className="mr-auto" data-testid="delete-cause">
          Delete…
        </Button>
      }
      title="Delete this cause?"
      description="It is removed from the investigation; the change is kept in the history."
      confirmLabel="Delete cause"
      destructive
      busy={remove.isPending}
      onConfirm={() =>
        remove
          .submit(cause)
          .then(onDeleted)
          .catch(() => null)
      }
    >
      {remove.error ? <RcaErrorAlert error={remove.error} /> : null}
    </ConfirmDialog>
  );
}

export interface CauseDialogProps {
  /** the cause edited; undefined = a new cause */
  cause?: RcaCaseCauseView;
  onClose: () => void;
}

/**
 * Add or edit a cause (P03 D10, §8 item 24) on the dialog shell: kind, cause code, statement, supporting evidence and
 * logic-tree nodes; Delete… on an existing cause. Same create / PATCH calls as before; mounted while open.
 */
export function CauseDialog({ cause, onClose }: CauseDialogProps) {
  const { rca } = useCaseWorkspace();
  const initial = useMemo(() => (cause ? causeFormOf(cause) : EMPTY_CAUSE_FORM), [cause]);
  const [form, setForm] = useState<CauseForm>(initial);
  const set = (patch: Partial<CauseForm>) => setForm((current) => ({ ...current, ...patch }));
  const { save, isPending, error } = useCauseSave(rca.id, cause);
  const changed = cause ? Object.keys(buildCausePatch(form, cause)).length > 0 : JSON.stringify(form) !== JSON.stringify(initial);
  const blocked = !causeFormValid(form) ? NO_STATEMENT : cause && !changed ? NO_CHANGE : null;
  const reasonId = useId();
  const submit = async () => {
    if (await save(form)) onClose();
  };
  const footer = (
    <>
      {cause && <DeleteCause cause={cause} onDeleted={onClose} />}
      <Button type="button" variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <DisabledReason id={reasonId} reason={blocked} />
      <Button type="button" disabled={blocked !== null || isPending} aria-describedby={blocked ? reasonId : undefined} onClick={() => void submit()} data-testid="save-cause">
        {cause ? 'Save cause' : 'Add cause'}
      </Button>
    </>
  );
  return (
    <DialogShell open onOpenChange={(open) => !open && !isPending && onClose()} size="md" title={cause ? 'Edit cause' : 'Add cause'} subtitle={rca.title} footer={footer} testId="cause-dialog">
      <div className="space-y-3">
        <CauseFields form={form} set={set} cause={cause} />
        {error ? <RcaErrorAlert error={error} /> : null}
      </div>
    </DialogShell>
  );
}
