import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import type { Option } from '@/features/plans-profiles-calendars/components/native-select';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { SaveFailureAlert } from '@/features/ux-kit/save-result';
import { StepForm, useSteps, type FormStep, type StepOutcome, type StepsState } from '@/features/ux-kit/step-form';
import { useAssetLookup } from '../shared/use-asset-lookup';
import { ImpactRuleConflicts } from './impact-rule-conflicts';
import { IMPACT_RULES_PATH } from './impact-rule-save-result';
import { ReviewStep, RuleStep, StandbyStep, WhyStep } from './impact-rule-steps';
import { refusedStepOf, useImpactRuleCreate, type ImpactRuleCreate } from './use-impact-rule-create';

/** The approval rule in the server's words (separation of duties): the dialog's subtitle (owner 14 Dec 2026). */
const DRAFT_LINE = 'A draft until a manager approver other than you approves it';

export interface ImpactRuleDialogProps {
  unitOptions: Option[];
  /** the unit the list is filtered to (`?unitId=`), preselected; the user may still pick another */
  initialUnitId: string;
  timezone: string;
  unitName: (id: string) => string;
  assetLabel: (id: string | null) => string;
  /** a typed percent ("50") as the plant's percentage text */
  share: (percent: string) => string;
  shortDateTime: (iso: string) => string;
  onClose: () => void;
}

interface OutcomeInput {
  form: ImpactRuleCreate;
  state: StepsState;
  props: ImpactRuleDialogProps;
}

/** Added: the row in the list, another rule, close. Refused: the reason, the overlapping versions and the way back. */
function outcomeOf({ form, state, props }: OutcomeInput): StepOutcome | null {
  const { saved, failure } = form;
  if (saved) {
    const view = `${IMPACT_RULES_PATH}?unitId=${encodeURIComponent(saved.unitId)}#unit-impact-rule-${saved.id}`;
    const again = () => { form.reset(); state.goTo(0); };
    return {
      kind: 'success',
      title: `Draft rule version ${saved.version} added`,
      detail: `${props.assetLabel(saved.assetId)} on ${props.unitName(saved.unitId)}`,
      actions: (
        <>
          <Button asChild><Link to={view} onClick={props.onClose}>View rule</Link></Button>
          <Button type="button" variant="secondary" onClick={again}>Add another</Button>
          <Button type="button" variant="secondary" onClick={props.onClose}>Close</Button>
        </>
      ),
    };
  }
  if (failure === null) return null;
  const back = () => { const step = refusedStepOf(failure); form.clearFailure(); state.goTo(step); };
  const detail = (
    <div className="space-y-2">
      <SaveFailureAlert error={failure} />
      <ImpactRuleConflicts error={failure} timezone={props.timezone} />
    </div>
  );
  return { kind: 'error', title: 'The rule was not added', detail, actions: <Button type="button" onClick={back}>Back to the form</Button> };
}

/** The asset choices of the chosen unit, and the standby choices (any other asset). */
function useAssetOptions(unitId: string, assetId: string) {
  const { assets } = useAssetLookup();
  const toOption = (a: (typeof assets)[number]) => ({ value: a.id, label: codeNameLabel(a) });
  return {
    assetOptions: assets.filter((a) => !unitId || a.unitId === unitId).map(toOption),
    standbyOptions: assets.filter((a) => a.id !== assetId).map(toOption),
  };
}

/**
 * "Add rule" (owner 14 Dec 2026): a draft unit impact rule as a step form in the dialog — Rule → Standby → Why and
 * validity → Review — then the success or the failure screen. Same checks, same create call, same body as before.
 * Mounted while open.
 */
export function ImpactRuleDialog(props: ImpactRuleDialogProps) {
  const form = useImpactRuleCreate(props.initialUnitId, props.timezone);
  const { assetOptions, standbyOptions } = useAssetOptions(form.values.unitId, form.values.assetId);
  const steps: FormStep[] = [
    { key: 'rule', label: 'Rule', content: <RuleStep form={form} unitOptions={props.unitOptions} assetOptions={assetOptions} />, blockedReason: form.blockedOf(0) },
    { key: 'standby', label: 'Standby', content: <StandbyStep form={form} standbyOptions={standbyOptions} />, blockedReason: form.blockedOf(1) },
    { key: 'why', label: 'Why and validity', content: <WhyStep form={form} timezone={props.timezone} />, blockedReason: form.blockedOf(2) },
    { key: 'review', label: 'Review', content: <ReviewStep form={form} unitName={props.unitName} assetLabel={props.assetLabel} share={props.share} shortDateTime={props.shortDateTime} timezone={props.timezone} /> },
  ];
  const state = useSteps(steps.length);
  const outcome = outcomeOf({ form, state, props });
  return (
    <DialogShell open onOpenChange={(open) => !open && !form.pending && props.onClose()} size="md" title="Add unit impact rule" subtitle={DRAFT_LINE} testId="impact-rule-dialog">
      <StepForm framed={false} testId="impact-rule-steps" steps={steps} state={state} submitLabel="Add draft rule" onSubmit={() => void form.submit()} submitting={form.pending} onCancel={props.onClose} outcome={outcome} />
    </DialogShell>
  );
}
