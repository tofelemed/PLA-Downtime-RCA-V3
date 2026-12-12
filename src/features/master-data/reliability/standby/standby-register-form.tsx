import { useState } from 'react';
import { useRegisterStandby } from '@/api/v2/queries/reliability-standby';
import type { StandbyEquipmentView, StandbyEvaluation } from '@/api/v2/types/reliability';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { nextSetupLink, useSaveFeedback, type SaveResult } from '@/features/ux-kit/save-result';
import { sectionNameOf } from '../../components/master-data-sections';
import { AssetSelect } from '../shared/asset-select';
import { useAssetLookup } from '../shared/use-asset-lookup';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { useOperationTimes } from '../work-orders/work-order-times';
import { STANDBY_PATH } from './standby-import-model';
import { EVALUATION_LABELS } from './standby-metrics-model';

const EVALUATIONS = Object.keys(EVALUATION_LABELS) as StandbyEvaluation[];
const REASON_ID = 'standby-register-reason';
const FROM_HINT_ID = 'standby-from-hint';

interface StandbyDraft {
  assetId: string;
  evaluation: StandbyEvaluation;
  /** null = now */
  from: string | null;
}

const EMPTY: StandbyDraft = { assetId: '', evaluation: 'demand', from: null };

export interface StandbyRegisterFormProps {
  format: ReliabilityFormat;
  /** in the header's dialog: the registration is saved, the caller shows the result dialog (`useAddDialog().saved`) */
  onSaved?: (result: SaveResult) => void;
  /** in the dialog: Cancel left of Register */
  onCancel?: () => void;
}

/** "Standby from" with its hint under it (page 47 ruling 24: the label stops carrying an explanation). */
function StandbyFrom({ value, timeZone, onChange }: { value: string | null; timeZone: string; onChange: (from: string | null) => void }) {
  return (
    <div className="space-y-1.5">
      <DateTimeInput label="Standby from" value={value} timeZone={timeZone} onChange={onChange} />
      <p id={FROM_HINT_ID} className="text-xs text-muted-foreground">
        Leave empty to start now.
      </p>
    </div>
  );
}

/**
 * Register an asset as standby equipment (SME D9): how maintenance judges it and from when (default now). One part of
 * 40 px fields (page 47 ruling 24); Register says why it waits. A registration ends in the result dialog (its own, or the
 * caller's through `onSaved`).
 */
export function StandbyRegisterForm({ format, onSaved, onCancel }: StandbyRegisterFormProps) {
  const [draft, setDraft] = useState<StandbyDraft>(EMPTY);
  const register = useRegisterStandby();
  const feedback = useSaveFeedback();
  const capabilities = useCapabilities();
  const { labelOf } = useAssetLookup();
  const times = useOperationTimes(format.timezone);
  const set = (change: Partial<StandbyDraft>) => setDraft((d) => ({ ...d, ...change }));
  const resultOf = (saved: StandbyEquipmentView): SaveResult => ({
    title: 'Standby equipment registered',
    recordLabel: labelOf(saved.assetId),
    message: `${EVALUATION_LABELS[saved.evaluation]}, on standby from ${times.at(saved.effectiveFrom)}.`,
    listPath: STANDBY_PATH,
    listLabel: sectionNameOf(STANDBY_PATH),
    onAddAnother: () => setDraft(EMPTY),
    next: nextSetupLink(STANDBY_PATH, { capabilities }),
  });
  const submit = async () => {
    const body = { assetId: draft.assetId, evaluation: draft.evaluation, effectiveFrom: draft.from ?? undefined };
    const saved = await feedback.run(() => register.submit(body), onSaved ? null : resultOf).catch(() => null);
    if (!saved) return;
    setDraft(EMPTY);
    onSaved?.(resultOf(saved));
  };
  const reason = draft.assetId ? null : 'Choose an asset first.';
  return (
    <>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        {feedback.alert}
        <FormPart>
          <AssetSelect size="form" id="standby-asset" label="Asset" required value={draft.assetId} onChange={(assetId) => set({ assetId })} />
          <div className="space-y-1.5">
            <Label htmlFor="standby-evaluation">Evaluated</Label>
            <select id="standby-evaluation" className={FORM_SELECT_CLASS} value={draft.evaluation} onChange={(e) => set({ evaluation: e.target.value as StandbyEvaluation })}>
              {EVALUATIONS.map((e) => <option key={e} value={e}>{EVALUATION_LABELS[e]}</option>)}
            </select>
          </div>
          <StandbyFrom value={draft.from} timeZone={format.timezone} onChange={(from) => set({ from })} />
        </FormPart>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DisabledReason id={REASON_ID} reason={reason} />
          {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>}
          <Button type="submit" disabled={Boolean(reason) || register.isPending} aria-describedby={reason ? REASON_ID : undefined}>
            {register.isPending ? 'Registering…' : 'Register'}
          </Button>
        </div>
      </form>
      {feedback.dialog}
    </>
  );
}
