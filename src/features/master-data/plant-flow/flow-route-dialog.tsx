import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useCreateFlowRoute } from '@/api/v2/queries/plant-model';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { focusFirstFieldOf } from '@/features/ux-kit/focus-first-field';
import { FormPart } from '@/features/ux-kit/form-part';
import type { Option } from '@/features/plans-profiles-calendars/components/native-select';
import type { FieldErrors } from '@/features/plans-profiles-calendars/model/profile-form';
import { refusalOf } from '@/features/plans-profiles-calendars/model/refusal';
import { FlowDateTimeField } from './flow-date-time-field';
import { BufferFields, RouteFields } from './flow-route-fields';
import { PlantFlowSaveAlert } from './plant-flow-save-alert';
import { emptyFlowRouteForm, flowRouteCreateBody, type FlowRouteFormValues, validateFlowRouteForm } from './plant-flow-form-model';

export interface FlowRouteDialogProps {
  unitOptions: Option[];
  timezone: string;
  onDone: () => void;
}

/** The approval rule in the server's words (`PROFILE_APPROVERS`, separation of duties), above the buttons (ruling 21). */
const DRAFT_LINE = 'Saved as a draft: a manager approver other than you approves it before stops propagate along it.';

function useFlowRouteSave(timezone: string, onDone: () => void) {
  const [values, setValues] = useState<FlowRouteFormValues>(emptyFlowRouteForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const create = useCreateFlowRoute();
  const feedback = useSaveFeedback();
  const set = <K extends keyof FlowRouteFormValues>(key: K, value: FlowRouteFormValues[K]) => setValues((prev) => ({ ...prev, [key]: value }));
  const fieldError = (key: string) => errors[key] ?? refusalOf(feedback.failure)?.fieldErrors[key];
  const save = async () => {
    const found = validateFlowRouteForm(values, timezone);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const saved = await feedback.run(() => create.submit(flowRouteCreateBody(values, timezone)), 'Draft route added').catch(() => null);
    if (saved) onDone();
  };
  return { values, set, fieldError, save, failure: feedback.failure, busy: create.isPending };
}

/**
 * "Add route" dialog (page 48 ruling 21): a draft route in three titled parts at 40 px — the route, the buffer between
 * the units and its validity — with the approval rule as one line above the buttons. Success is a toast and the dialog
 * closes (the draft appears in the table); a refusal is the red alert at the top, the input kept.
 */
export function FlowRouteDialog({ unitOptions, timezone, onDone }: FlowRouteDialogProps) {
  const { values, set, fieldError, save, failure, busy } = useFlowRouteSave(timezone, onDone);
  const fields = { values, set, fieldError };
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onDone()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" aria-describedby={undefined} onOpenAutoFocus={focusFirstFieldOf}>
        <DialogHeader>
          <DialogTitle>Add route</DialogTitle>
        </DialogHeader>
        <form noValidate className="space-y-4" data-testid="flow-route-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <PlantFlowSaveAlert error={failure} timezone={timezone} />
          <RouteFields {...fields} unitOptions={unitOptions} />
          <BufferFields {...fields} />
          <FormPart title="Validity">
            <FlowDateTimeField id="routeEffectiveFrom" label="Effective from" required value={values.effectiveFrom} timezone={timezone} error={fieldError('effectiveFrom')} onChange={(v) => set('effectiveFrom', v)} />
            <FlowDateTimeField id="routeEffectiveTo" label="Effective to (optional)" value={values.effectiveTo} timezone={timezone} error={fieldError('effectiveTo')} onChange={(v) => set('effectiveTo', v)} />
          </FormPart>
          <p className="text-sm text-muted-foreground">{DRAFT_LINE}</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onDone} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add draft route'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
