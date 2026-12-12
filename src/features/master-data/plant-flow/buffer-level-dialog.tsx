import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/features/ux-kit/controls/input';
import { useRecordBufferLevel } from '@/api/v2/queries/plant-model';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { focusFirstFieldOf } from '@/features/ux-kit/focus-first-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { FormField } from '@/features/plans-profiles-calendars/components/form-field';
import { NativeSelect } from '@/features/plans-profiles-calendars/components/native-select';
import type { FieldErrors } from '@/features/plans-profiles-calendars/model/profile-form';
import { refusalOf } from '@/features/plans-profiles-calendars/model/refusal';
import { FlowDateTimeField } from './flow-date-time-field';
import { PlantFlowSaveAlert } from './plant-flow-save-alert';
import { bufferLevelCreateBody, type BufferLevelFormValues, type BufferOption, emptyBufferLevelForm, uomOfBuffer, validateBufferLevelForm } from './plant-flow-form-model';

export interface BufferLevelDialogProps {
  bufferOptions: BufferOption[];
  timezone: string;
  onClose: () => void;
}

function useBufferLevelSave(timezone: string, onClose: () => void) {
  const [values, setValues] = useState<BufferLevelFormValues>(emptyBufferLevelForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const record = useRecordBufferLevel();
  const feedback = useSaveFeedback();
  const set = <K extends keyof BufferLevelFormValues>(key: K, value: BufferLevelFormValues[K]) => setValues((prev) => ({ ...prev, [key]: value }));
  const fieldError = (key: string) => errors[key] ?? refusalOf(feedback.failure)?.fieldErrors[key];
  const save = async () => {
    const found = validateBufferLevelForm(values, timezone);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const saved = await feedback.run(() => record.submit(bufferLevelCreateBody(values, timezone)), 'Buffer level recorded').catch(() => null);
    if (saved) onClose();
  };
  return { values, set, setValues, fieldError, save, failure: feedback.failure, busy: record.isPending };
}

/**
 * "Record buffer level" dialog (page 48 ruling 22): Buffer* · Read at*; Level* · Unit* at 40 px. Choosing a buffer fills
 * Unit with its route's inventory unit, still editable (the server refuses another one). A recorded level ends in a toast
 * and the dialog closes; a refusal is the red alert at the top, the input kept.
 */
export function BufferLevelDialog({ bufferOptions, timezone, onClose }: BufferLevelDialogProps) {
  const { values, set, setValues, fieldError, save, failure, busy } = useBufferLevelSave(timezone, onClose);
  const chooseBuffer = (routeKey: string) => setValues((prev) => ({ ...prev, routeKey, uom: uomOfBuffer(bufferOptions, routeKey) ?? prev.uom }));
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-[560px]" aria-describedby={undefined} onOpenAutoFocus={focusFirstFieldOf}>
        <DialogHeader>
          <DialogTitle>Record buffer level</DialogTitle>
        </DialogHeader>
        <form noValidate className="space-y-4" data-testid="buffer-level-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <PlantFlowSaveAlert error={failure} timezone={timezone} />
          <FormPart>
            <FormField id="levelRoute" label="Buffer" error={fieldError('fromUnitId')} required>
              <NativeSelect id="levelRoute" size="form" value={values.routeKey} options={bufferOptions} placeholder="Choose…" onChange={chooseBuffer} />
            </FormField>
            <FlowDateTimeField id="levelAt" label="Read at" required value={values.observedAt} timezone={timezone} error={fieldError('observedAt')} onChange={(v) => set('observedAt', v)} />
            <FormField id="levelValue" label="Level" error={fieldError('level')} required>
              <DecimalInput id="levelValue" value={values.level} onChange={(v) => set('level', v)} aria-label="Buffer level" />
            </FormField>
            <FormField id="levelUom" label="Unit" error={fieldError('uom')} required>
              <Input id="levelUom" value={values.uom} onChange={(e) => set('uom', e.target.value)} />
            </FormField>
          </FormPart>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Recording…' : 'Record level'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
