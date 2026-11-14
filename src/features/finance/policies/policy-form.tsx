import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { Button } from '@/components/ui/button';
import { useCreateValuationPolicy } from '@/api/v2/queries/valuation';
import type { DefaultBasis, ValuationPolicyView } from '@/api/v2/types/valuation';
import { usePlantDates } from '@/features/codes-admin/hooks/use-plant-dates';
import { Section } from '@/features/ux-kit/page-layout';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { useCalendarPreference } from '@/lib/dates';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { selfApprovalNote } from '@/features/ux-kit/format/self-approval-note';
import { serverFieldErrors, type FieldErrors } from '../model/field-errors';
import { policyFormHelp } from '../model/finance-help';
import { POLICY_FIELD_VOCABULARY } from '../model/policy-field-vocabulary';
import { policyCreateBody, policyFormOf, validatePolicyForm, type PolicyFormValues } from '../model/policy-form';
import { EconomicFields, ExchangeRateFields } from './economic-fields';
import { CurrenciesPart, NotesPart, StartPart, ValuationViewPart, type PolicyPartProps } from './policy-form-parts';

export interface PolicyFormProps {
  source: ValuationPolicyView | null;
  /** default basis of a fresh version (the version in force) */
  freshBasis?: DefaultBasis | null;
  /** the saved version: the page shows the result dialog */
  onSaved: (policy: ValuationPolicyView) => void;
  /** where Cancel goes (a fixed link, never browser history) */
  cancelTo: string;
}

/**
 * A new valuation policy version, not approved yet; a finance approver (not the author) records the sign-off
 * afterwards (SME V1). A refused save is the red alert at the top (the input stays); a saved one is reported
 * by the page (`onSaved`).
 */
export function PolicyForm({ source, freshBasis = null, onSaved, cancelTo }: PolicyFormProps) {
  const { timezone } = usePlantDates();
  const calendar = useCalendarPreference().calendar;
  const { isSuperAdmin } = useCapabilities();
  const initial = useMemo(() => policyFormOf(source, freshBasis), [source, freshBasis]);
  const [values, setValues] = useState<PolicyFormValues>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);
  const create = useCreateValuationPolicy();
  const feedback = useSaveFeedback(POLICY_FIELD_VOCABULARY);
  useUnsavedChangesGuard(hasUnsavedChanges(values, initial, [create.isPending, saved]));
  const set: PolicyPartProps['set'] = (key, value) => setValues((prev) => ({ ...prev, [key]: value }));
  const serverErrors = serverFieldErrors(create.error, POLICY_FIELD_VOCABULARY);
  const fieldError = (key: string) => errors[key] ?? serverErrors[key];
  const save = async () => {
    const found = validatePolicyForm(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const policy = await feedback.run(() => create.submit(policyCreateBody(values)), null).catch(() => null);
    if (!policy) return;
    setSaved(true);
    onSaved(policy);
  };
  const parts = { values, set, fieldError };
  return (
    <Section framed title="Details" help={policyFormHelp(selfApprovalNote(isSuperAdmin, 'version'))} attributes={{ 'data-testid': 'policy-form' }}>
      <div className="space-y-4">
        {feedback.alert}
        <ValuationViewPart {...parts} />
        <CurrenciesPart {...parts} />
        <ExchangeRateFields values={values.economic} errors={fieldError} onChange={(economic) => set('economic', economic)} />
        <EconomicFields values={values.economic} errors={fieldError} onChange={(economic) => set('economic', economic)} />
        <StartPart {...parts} timezone={timezone} calendar={calendar} errors={{ ...serverErrors, ...errors }} saveError={create.error} />
        <NotesPart {...parts} />
        <div className="flex gap-2 border-t pt-4">
          <Button onClick={save} disabled={create.isPending || saved} data-testid="policy-save">
            Save version (not approved)
          </Button>
          <Button variant="outline" asChild>
            <Link to={cancelTo}>Cancel</Link>
          </Button>
        </div>
      </div>
    </Section>
  );
}
