import { useState } from 'react';
import { FormPart } from '@/features/ux-kit/form-part';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { useCreateUnitImpactRule } from '@/api/v2/queries/unit-impact-rules';
import type { UnitImpactMode, UnitImpactRuleView } from '@/api/v2/types/unit-impact';
import { FormField } from '@/features/plans-profiles-calendars/components/form-field';
import { NativeSelect, type Option } from '@/features/plans-profiles-calendars/components/native-select';
import { PlantDateTimeField } from '@/features/plans-profiles-calendars/components/plant-date-time-field';
import type { FieldErrors } from '@/features/plans-profiles-calendars/model/profile-form';
import { refusalOf } from '@/features/plans-profiles-calendars/model/refusal';
import { useSaveFeedback, type SaveResult } from '@/features/ux-kit/save-result';
import { useAssetLookup } from '../shared/use-asset-lookup';
import { ImpactRuleConflicts } from './impact-rule-conflicts';
import { emptyImpactRuleForm, IMPACT_MODE_LABELS, impactRuleCreateBody, type ImpactRuleFormValues, validateImpactRuleForm } from './impact-rule-form-model';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

const MODE_OPTIONS: Option[] = (Object.keys(IMPACT_MODE_LABELS) as UnitImpactMode[]).map((m) => ({ value: m, label: IMPACT_MODE_LABELS[m] }));

export interface ImpactRuleFormProps {
  unitOptions: Option[];
  /** the unit the list is filtered to (`?unitId=`), preselected; the user may still pick another */
  initialUnitId?: string;
  timezone: string;
  /** the result dialog of the added draft */
  resultOf: (rule: UnitImpactRuleView) => SaveResult;
  /** the draft was stored: the page closes the dialog and shows the result (`useAddDialog().saved`) */
  onSaved: (result: SaveResult) => void;
  onCancel: () => void;
}

/**
 * A draft rule: the unit, the asset, how its stop affects the unit, and the standby that may take over.
 * Shown in the page's "Add rule" dialog; a refusal is the red alert at its top, the input kept.
 */
export function ImpactRuleForm({ unitOptions, initialUnitId = '', timezone, resultOf, onSaved, onCancel }: ImpactRuleFormProps) {
  const [values, setValues] = useState<ImpactRuleFormValues>(() => ({ ...emptyImpactRuleForm(), unitId: initialUnitId }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const create = useCreateUnitImpactRule();
  const feedback = useSaveFeedback();
  const { assets } = useAssetLookup();
  const set = <K extends keyof ImpactRuleFormValues>(key: K, value: ImpactRuleFormValues[K]) => setValues((prev) => ({ ...prev, [key]: value }));
  const fieldError = (key: string) => errors[key] ?? refusalOf(feedback.failure)?.fieldErrors[key];
  const assetOptions = assets.filter((a) => !values.unitId || a.unitId === values.unitId).map((a) => ({ value: a.id, label: codeNameLabel(a) }));
  const standbyOptions = assets.filter((a) => a.id !== values.assetId).map((a) => ({ value: a.id, label: codeNameLabel(a) }));

  const save = async () => {
    const found = validateImpactRuleForm(values, timezone);
    setErrors(found);
    feedback.clearFailure();
    if (Object.keys(found).length > 0) return;
    // a refusal stays in the red alert at the top, with the input kept
    const saved = await feedback.run(() => create.submit(impactRuleCreateBody(values, timezone)), null).catch(() => null);
    if (saved) onSaved(resultOf(saved));
  };

  return (
    <div className="space-y-4" data-testid="impact-rule-form">
      {feedback.alert}
      <ImpactRuleConflicts error={feedback.failure} timezone={timezone} />
      {/* titled parts in aligned columns, 40 px controls (page 51 ruling 14) */}
      <FormPart title="Rule">
        <FormField id="impactUnit" label="Unit" error={fieldError('unitId')}>
          <NativeSelect size="form" id="impactUnit" value={values.unitId} options={unitOptions} placeholder="Choose…" onChange={(v) => set('unitId', v)} />
        </FormField>
        <FormField id="impactAsset" label="Asset" error={fieldError('assetId')}>
          <NativeSelect size="form" id="impactAsset" value={values.assetId} options={assetOptions} placeholder="Choose…" onChange={(v) => set('assetId', v)} />
        </FormField>
        <FormField id="impactMode" label="Impact on the unit" error={fieldError('mode')}>
          <NativeSelect size="form" id="impactMode" value={values.mode} options={MODE_OPTIONS} onChange={(v) => set('mode', v as UnitImpactMode)} />
        </FormField>
        {values.mode === 'fractional' && (
          <FormField id="impactPercent" label="Share of the rate lost (%)" error={fieldError('fraction')}>
            <Input id="impactPercent" inputMode="decimal" value={values.percent} placeholder="50" onChange={(e) => set('percent', e.target.value)} />
          </FormField>
        )}
      </FormPart>
      <FormPart title="Standby">
        <FormField id="impactStandby" label="Standby that takes over (optional)" error={fieldError('standbyAssetId')}>
          <NativeSelect size="form" id="impactStandby" value={values.standbyAssetId} options={standbyOptions} placeholder="No standby" onChange={(v) => set('standbyAssetId', v)} />
        </FormField>
        <FormField id="impactTakeover" label="Takeover window (s)" error={fieldError('takeoverSeconds')}>
          <Input id="impactTakeover" inputMode="numeric" value={values.takeoverSeconds} onChange={(e) => set('takeoverSeconds', e.target.value)} />
        </FormField>
      </FormPart>
      <FormPart title="Why">
        <FormField id="impactReason" label="Why" error={fieldError('reason')} className="sm:col-span-2">
          <Input id="impactReason" value={values.reason} placeholder="One of two feed trains" onChange={(e) => set('reason', e.target.value)} />
        </FormField>
      </FormPart>
      <FormPart title="Validity">
        <PlantDateTimeField id="impactFrom" label="Effective from" value={values.effectiveFrom} timezone={timezone} error={fieldError('effectiveFrom')} onChange={(v) => set('effectiveFrom', v)} />
        <PlantDateTimeField id="impactTo" label="Effective to (optional)" value={values.effectiveTo} timezone={timezone} error={fieldError('effectiveTo')} onChange={(v) => set('effectiveTo', v)} />
      </FormPart>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={save} disabled={create.isPending}>
          Add draft rule
        </Button>
      </div>
    </div>
  );
}
