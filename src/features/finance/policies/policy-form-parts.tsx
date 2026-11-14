import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { DefaultBasis, FxPolicy, TimeBasisRule } from '@/api/v2/types/valuation';
import { NativeSelect } from '@/features/integration-console/components/native-select';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { FormPart } from '@/features/ux-kit/form-part';
import { DEFAULT_BASIS_LABELS, FX_POLICY_LABELS, TIME_BASIS_RULE_LABELS } from '@/features/ux-kit/labels';
import type { CalendarSystem } from '@/lib/dates';
import { FinanceField } from '../components/finance-field';
import type { FieldErrors } from '../model/field-errors';
import { REPORTING_CURRENCIES, type PolicyFormValues } from '../model/policy-form';
import { ImpactCodePicker } from './impact-code-picker';
import { PolicyBackdateFields } from './policy-backdate-fields';

const options = (labels: Readonly<Record<string, string>>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

/** What a part of the policy form reads and sets (page 55 ruling 12). */
export interface PolicyPartProps {
  values: PolicyFormValues;
  set: <K extends keyof PolicyFormValues>(key: K, value: PolicyFormValues[K]) => void;
  fieldError: (key: string) => string | undefined;
}

/** "Valuation view": the default view and the time-based costs; the independent components picker under it when chosen. */
export function ValuationViewPart({ values, set, fieldError }: PolicyPartProps) {
  return (
    <FormPart title="Valuation view">
      <FinanceField id="defaultBasis" label="Default valuation view" error={fieldError('defaultBasis')}>
        <NativeSelect id="defaultBasis" size="form" value={values.defaultBasis} options={options(DEFAULT_BASIS_LABELS)} onChange={(v) => set('defaultBasis', v as DefaultBasis)} />
      </FinanceField>
      <FinanceField id="timeBasisRule" label="Time-based costs">
        <NativeSelect id="timeBasisRule" size="form" value={values.timeBasisRule} options={options(TIME_BASIS_RULE_LABELS)} onChange={(v) => set('timeBasisRule', v as TimeBasisRule)} />
      </FinanceField>
      {values.timeBasisRule === 'independent_components' && (
        <div className="sm:col-span-2">
          <ImpactCodePicker selected={values.independentImpactCodeIds} onChange={(ids) => set('independentImpactCodeIds', ids)} />
        </div>
      )}
    </FormPart>
  );
}

/** "Currencies": the reporting currencies (every valued loss is stored in each) and the currency conversion. */
export function CurrenciesPart({ values, set, fieldError }: PolicyPartProps) {
  const toggle = (code: string, on: boolean) => set('reportingCurrencies', on ? [...values.reportingCurrencies, code] : values.reportingCurrencies.filter((entry) => entry !== code));
  return (
    <FormPart title="Currencies">
      <FinanceField id="reportingCurrencies" label="Reporting currencies" error={fieldError('reportingCurrencies')}>
        <div className="flex h-10 items-center gap-4" id="reportingCurrencies" role="group" aria-label="Reporting currencies">
          {REPORTING_CURRENCIES.map((code) => (
            <div key={code} className="flex items-center gap-1">
              <Checkbox id={`currency-${code}`} checked={values.reportingCurrencies.includes(code)} onCheckedChange={(on) => toggle(code, on === true)} />
              <Label htmlFor={`currency-${code}`}>{code}</Label>
            </div>
          ))}
        </div>
      </FinanceField>
      <FinanceField id="fxPolicy" label="Currency conversion">
        <NativeSelect id="fxPolicy" size="form" value={values.fxPolicy} options={options(FX_POLICY_LABELS)} onChange={(v) => set('fxPolicy', v as FxPolicy)} />
      </FinanceField>
    </FormPart>
  );
}

export interface StartPartProps extends PolicyPartProps {
  timezone: string;
  calendar: CalendarSystem;
  errors: FieldErrors;
  saveError: unknown;
}

/** "Start": when the version starts, the Commissioning disclosure and the restatement choice. */
export function StartPart({ values, set, fieldError, timezone, calendar, errors, saveError }: StartPartProps) {
  return (
    <FormPart title="Start">
      <FinanceField id="effectiveFrom" label="Starts" withLabel={false} error={fieldError('effectiveFrom')}>
        <DateTimeInput
          label="Starts"
          value={values.effectiveFrom}
          timeZone={timezone}
          calendar={calendar}
          onChange={(iso) => set('effectiveFrom', iso)}
          required={values.backdate.effectiveFrom === null}
          disabled={values.backdate.effectiveFrom !== null}
        />
      </FinanceField>
      <div className="sm:col-span-2">
        <PolicyBackdateFields
          backdate={values.backdate}
          restateApproved={values.restateApproved}
          onBackdate={(backdate) => set('backdate', backdate)}
          onRestate={(restate) => set('restateApproved', restate)}
          errors={errors}
          saveError={saveError}
        />
      </div>
    </FormPart>
  );
}

/** "Notes": optional free text; the part names the field. */
export function NotesPart({ values, set, fieldError }: PolicyPartProps) {
  return (
    <FormPart title="Notes">
      <div className="sm:col-span-2">
        <FinanceField id="policyNotes" label="Notes" withLabel={false} hint="Optional." error={fieldError('notes')}>
          <Textarea id="policyNotes" aria-label="Notes" value={values.notes} onChange={(e) => set('notes', e.target.value)} />
        </FinanceField>
      </div>
    </FormPart>
  );
}
