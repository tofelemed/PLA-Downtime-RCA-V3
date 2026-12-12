import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { Section } from '@/features/ux-kit/page-layout';
import { WarningNote } from '@/features/ux-kit/report-look';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { RefusalNotice } from '../components/refusal-notice';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { needsChangeReason, usePlanForm, type PlanFormMode } from '../hooks/use-plan-form';
import { planFormHelp } from '../model/plan-form-help';
import { CopyFromPlan } from './copy-from-plan';
import { CreateVersionConfirm } from './create-version-confirm';
import { ManualTargetsEditor } from './manual-targets-editor';
import { ChangeReasonPart, PlanPart, TargetsPart, WindowPart } from './plan-form-parts';
import { SlicesEditor } from './slices-editor';

export interface PlanFormProps {
  mode: PlanFormMode;
  refs: PlanningRefs;
  cancelTo: string;
  onSaved: (planId: string) => void;
}

type Form = ReturnType<typeof usePlanForm>;

/** The primary: "Save draft" ("Saving…" while it runs), or "Create version" with its confirmation (ruling 15). */
function SaveButton({ form, mode, onSave }: { form: Form; mode: PlanFormMode; onSave: () => Promise<void> }) {
  if (mode.kind === 'new-version') return <CreateVersionConfirm plan={mode.plan} version={mode.version} pending={form.pending} validate={form.validate} onConfirm={onSave} />;
  return (
    <Button onClick={() => void onSave()} disabled={form.pending} data-testid="plan-save">
      {form.pending ? 'Saving…' : 'Save draft'}
    </Button>
  );
}

/** Ruling 12: saving a draft whose periods are generated clears them. */
function GeneratedDraftNote({ mode }: { mode: PlanFormMode }) {
  if (mode.kind !== 'edit' || !mode.version.periodsGeneratedAt) return null;
  return (
    <WarningNote lead="Saving clears the generated periods:" testId="plan-generated-note">
      generate them again before approval.
    </WarningNote>
  );
}

/**
 * The plan form (page 35): one framed card "Details" with its help and titled parts — Start from an existing plan (new
 * plan), Plan, Window, Targets, Products, Manual shift targets (manual basis), Change reason — then any refusal, the
 * generated-periods note and the buttons. No default rate anywhere: the targets come from the preview on the plan page.
 */
export function PlanForm({ mode, refs, cancelTo, onSaved }: PlanFormProps) {
  const form = usePlanForm(mode, refs.timezone);
  useUnsavedChangesGuard(form.dirty);
  const save = async () => {
    const planId = await form.submit();
    if (planId) onSaved(planId);
  };
  const changeSlices = (rows: typeof form.values.slices) => form.merge({ slices: rows, ...(rows.length !== form.values.slices.length ? { manualTargets: [] } : {}) });
  return (
    <Section framed title="Details" help={planFormHelp(mode.kind)} attributes={{ 'data-testid': 'plan-form' }}>
      <div className="space-y-4">
        {mode.kind === 'create' && <CopyFromPlan onCopy={form.merge} />}
        <PlanPart form={form} mode={mode} refs={refs} />
        <WindowPart form={form} refs={refs} />
        <TargetsPart form={form} />
        <SlicesEditor rows={form.values.slices} productOptions={refs.productOptions} errors={form.errors} timezone={refs.timezone} onChange={changeSlices} />
        {form.values.basis === 'manual' && <ManualTargetsEditor rows={form.values.manualTargets ?? []} slices={form.values.slices} timezone={refs.timezone} errors={form.errors} productName={refs.productName} onChange={(rows) => form.set('manualTargets', rows)} />}
        <ChangeReasonPart form={form} required={needsChangeReason(mode)} />
        <RefusalNotice error={form.error} timezone={refs.timezone} />
        <GeneratedDraftNote mode={mode} />
        <div className="flex flex-wrap gap-2">
          <SaveButton form={form} mode={mode} onSave={save} />
          <Button asChild variant="outline">
            <Link to={cancelTo}>Cancel</Link>
          </Button>
        </div>
      </div>
    </Section>
  );
}
