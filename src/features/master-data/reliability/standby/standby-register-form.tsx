import { useState } from 'react';
import { useRegisterStandby } from '@/api/v2/queries/reliability-standby';
import type { StandbyEquipmentView, StandbyEvaluation } from '@/api/v2/types/reliability';
import { Label } from '@/components/ui/label';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { StepForm, useSteps, type FormStep, type StepOutcome } from '@/features/ux-kit/step-form';
import { AssetSelect } from '../shared/asset-select';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { useOperationTimes, type OperationTimes } from '../work-orders/work-order-times';
import { EVALUATION_LABELS } from './standby-metrics-model';
import { useStandbyAssets } from './use-standby-assets';

const EVALUATIONS = Object.keys(EVALUATION_LABELS) as StandbyEvaluation[];
/** On hover of "Standby from" (owner 14 Dec 2026: no hint text under fields). */
const FROM_HOVER = 'Leave empty to start now.';
const NO_ASSET = 'Choose an asset first.';

interface StandbyDraft {
  assetId: string;
  evaluation: StandbyEvaluation;
  /** null = now */
  from: string | null;
}

const EMPTY: StandbyDraft = { assetId: '', evaluation: 'demand', from: null };

interface StepProps {
  draft: StandbyDraft;
  set: (change: Partial<StandbyDraft>) => void;
  timeZone: string;
}

/** Step 1: the asset, how maintenance judges it, and from when (empty = now). */
function StandbyStep({ draft, set, timeZone }: StepProps) {
  return (
    <div className="space-y-3">
      <div className="max-w-sm">
        <AssetSelect size="form" id="standby-asset" label="Asset" required value={draft.assetId} onChange={(assetId) => set({ assetId })} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="standby-evaluation">Evaluated</Label>
        <select id="standby-evaluation" className={`${FORM_SELECT_CLASS} max-w-sm`} value={draft.evaluation} onChange={(e) => set({ evaluation: e.target.value as StandbyEvaluation })}>
          {EVALUATIONS.map((e) => <option key={e} value={e}>{EVALUATION_LABELS[e]}</option>)}
        </select>
      </div>
      <div title={FROM_HOVER}>
        <DateTimeInput label="Standby from" value={draft.from} timeZone={timeZone} onChange={(from) => set({ from })} />
      </div>
    </div>
  );
}

/** Step 2: what is about to be registered, as label and value rows. */
function ReviewStep({ draft, assetLabel, times }: { draft: StandbyDraft; assetLabel: (id: string) => string; times: OperationTimes }) {
  return (
    <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[8rem_minmax(0,1fr)]" data-testid="standby-register-review">
      <dt className="text-muted-foreground">Asset</dt>
      <dd>{assetLabel(draft.assetId)}</dd>
      <dt className="text-muted-foreground">Evaluated</dt>
      <dd>{EVALUATION_LABELS[draft.evaluation]}</dd>
      <dt className="text-muted-foreground">Standby from</dt>
      <dd>{draft.from ? times.at(draft.from) : 'Now'}</dd>
    </dl>
  );
}

interface OutcomeInput {
  saved: StandbyEquipmentView | null;
  failure: unknown;
  assetLabel: (id: string) => string;
  times: OperationTimes;
  actions: { addAnother: () => void; backToForm: () => void; onClose: () => void };
}

/** Registered: the asset, how it is judged and from when; Add another or Close. Refused: the reason and the way back. */
function outcomeOf({ saved, failure, assetLabel, times, actions }: OutcomeInput): StepOutcome | null {
  if (saved) {
    return {
      kind: 'success',
      title: 'Standby equipment registered',
      detail: `${assetLabel(saved.assetId)} · ${EVALUATION_LABELS[saved.evaluation]} · on standby from ${times.at(saved.effectiveFrom)}`,
      actions: (
        <>
          <Button type="button" variant="secondary" onClick={actions.addAnother}>Add another</Button>
          <Button type="button" onClick={actions.onClose}>Close</Button>
        </>
      ),
    };
  }
  if (failure === null) return null;
  return { kind: 'error', title: 'The registration was not saved', detail: <FriendlyErrorAlert error={failure} />, actions: <Button type="button" onClick={actions.backToForm}>Back to the form</Button> };
}

/** The register command and its result: the saved registration or the refusal. */
function useRegistration() {
  const register = useRegisterStandby();
  const [saved, setSaved] = useState<StandbyEquipmentView | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const submit = async (draft: StandbyDraft) => {
    setFailure(null);
    try {
      setSaved(await register.submit({ assetId: draft.assetId, evaluation: draft.evaluation, effectiveFrom: draft.from ?? undefined }));
    } catch (error) {
      setFailure(error);
    }
  };
  return { saved, failure, pending: register.isPending, submit, clear: () => { setSaved(null); setFailure(null); } };
}

/**
 * Register an asset as standby equipment (SME D9) as a step form in its dialog (owner 14 Dec 2026): Standby → Review,
 * then the success screen or the failure screen. Same register call and body as before; mounted while open.
 */
export function StandbyRegisterDialog({ format, onClose }: { format: ReliabilityFormat; onClose: () => void }) {
  const [draft, setDraft] = useState<StandbyDraft>(EMPTY);
  const registration = useRegistration();
  const { labelOf } = useStandbyAssets();
  const times = useOperationTimes(format.timezone);
  const set = (change: Partial<StandbyDraft>) => setDraft((d) => ({ ...d, ...change }));
  const blocked = draft.assetId ? null : NO_ASSET;
  const steps: FormStep[] = [
    { key: 'standby', label: 'Standby', content: <StandbyStep draft={draft} set={set} timeZone={format.timezone} />, blockedReason: blocked },
    { key: 'review', label: 'Review', content: <ReviewStep draft={draft} assetLabel={labelOf} times={times} />, blockedReason: blocked },
  ];
  const state = useSteps(steps.length);
  const addAnother = () => {
    setDraft(EMPTY);
    registration.clear();
    state.goTo(0);
  };
  const backToForm = () => {
    registration.clear();
    state.goTo(0);
  };
  const outcome = outcomeOf({ saved: registration.saved, failure: registration.failure, assetLabel: labelOf, times, actions: { addAnother, backToForm, onClose } });
  return (
    <DialogShell open onOpenChange={(open) => !open && !registration.pending && onClose()} size="md" title="Register standby equipment" testId="standby-register-dialog">
      <StepForm framed={false} testId="standby-register" steps={steps} state={state} submitLabel="Register" onSubmit={() => void registration.submit(draft)} submitting={registration.pending} onCancel={onClose} outcome={outcome} />
    </DialogShell>
  );
}
