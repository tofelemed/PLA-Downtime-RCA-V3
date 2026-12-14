import { Input } from '@/features/ux-kit/controls/input';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { cn } from '@/lib/utils';
import type { DraftErrors, RcaPolicyDraft } from './rca-policy-draft';
import { REPEAT_MATCH_LABELS } from './rca-policy-text';

export type SetDraft = <K extends keyof RcaPolicyDraft>(key: K, value: RcaPolicyDraft[K]) => void;

export interface TriggerFieldsProps {
  draft: RcaPolicyDraft;
  set: SetDraft;
  errors: DraftErrors;
}

interface TextFieldProps {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** a number field opens the decimal keypad; a list of words does not (ruling 11) */
  numeric?: boolean;
}

/** A labelled field sized to its content; what it sets on hover (owner 14 Dec 2026: no hint text under fields). */
function TextField({ id, label, hint, value, onChange, error, numeric = true }: TextFieldProps) {
  return (
    <FormField id={id} label={label} error={error}>
      <Input id={id} title={hint} inputMode={numeric ? 'decimal' : undefined} className={numeric ? 'w-32' : 'w-64 max-w-full'} value={value} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

interface ChoiceProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (value: T) => void;
  error?: string;
}

/** A 40 px native select (ruling 11, `FORM_SELECT_CLASS`); only its own options can be chosen. */
function Choice<T extends string>({ id, label, value, options, onChange, error }: ChoiceProps<T>) {
  const pick = (picked: string) => {
    const option = options.find(([key]) => key === picked);
    if (option) onChange(option[0]);
  };
  return (
    <FormField id={id} label={label} error={error}>
      <select id={id} className={cn(FORM_SELECT_CLASS, 'w-auto max-w-full')} value={value} onChange={(e) => pick(e.target.value)}>
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </FormField>
  );
}

const REPEAT_MATCH_OPTIONS = Object.entries(REPEAT_MATCH_LABELS) as Array<[RcaPolicyDraft['repeatMatch'], string]>;
const AUTO_OPTIONS: ReadonlyArray<readonly [RcaPolicyDraft['autoCreate'], string]> = [
  ['recommend', 'Recommend an investigation on the event'],
  ['create', 'Open an investigation automatically'],
];

/** The Triggers part (ruling 10): the SME D17 production triggers in today's order, then what a firing does. */
export function TriggerFields({ draft, set, errors }: TriggerFieldsProps) {
  return (
    <>
      <TextField id="rca-duration" label="Long unplanned stop (minutes)" hint="An unplanned stop at least this long triggers; 0 switches it off." value={draft.durationMinutes} error={errors.durationMinutes} onChange={(v) => set('durationMinutes', v)} />
      <TextField id="rca-quantity" label="Lost quantity (% of the unit's daily plan)" hint="Approved lost quantity of one stop at or above this share triggers; empty = off." value={draft.lostQuantityPercent} error={errors.lostQuantityPercent} onChange={(v) => set('lostQuantityPercent', v)} />
      <TextField id="rca-repeat-count" label="Repeated incidents" hint="This many incidents…" value={draft.repeatCount} error={errors.repeatCount} onChange={(v) => set('repeatCount', v)} />
      <TextField id="rca-repeat-days" label="…within (days)" hint="…inside this many days trigger." value={draft.repeatWindowDays} error={errors.repeatWindowDays} onChange={(v) => set('repeatWindowDays', v)} />
      <Choice id="rca-repeat-match" label="Counted as the same problem when they share" value={draft.repeatMatch} options={REPEAT_MATCH_OPTIONS} onChange={(v) => set('repeatMatch', v)} />
      <TextField id="rca-cumulative-hours" label="Bad-actor trigger: same-mode unplanned downtime (hours)" hint="Unplanned downtime of one asset and failure mode, summed back over the window from each stop; empty = off." value={draft.cumulativeHours} error={errors.cumulativeHours} onChange={(v) => set('cumulativeHours', v)} />
      <TextField id="rca-cumulative-days" label="…within (days)" hint="The bad-actor trigger’s window, counted back from each stop." value={draft.cumulativeDays} error={errors.cumulativeDays} onChange={(v) => set('cumulativeDays', v)} />
      <Choice id="rca-auto" label="When a trigger fires" value={draft.autoCreate} options={AUTO_OPTIONS} onChange={(v) => set('autoCreate', v)} />
    </>
  );
}

/** The money limit's currency, shown, not chosen: USD only (owner decision 9). */
function FixedCostCurrency() {
  return (
    <dl className="space-y-0.5" data-testid="rca-cost-currency">
      <dt className="text-sm text-muted-foreground">Money limit currency</dt>
      <dd className="text-sm">{REPORTING_CURRENCY}</dd>
    </dl>
  );
}

/** Critical assets and the money limit (finance sets the amount, in USD). */
export function OverrideFields({ draft, set, errors }: TriggerFieldsProps) {
  return (
    <>
      <TextField id="rca-critical" label="Critical asset criticalities" hint="Comma-separated asset criticality values, e.g. Critical." value={draft.criticalities} numeric={false} onChange={(v) => set('criticalities', v)} />
      <TextField id="rca-critical-factor" label="Critical-asset threshold factor" hint="0.5 halves the duration, quantity and bad-actor thresholds." value={draft.criticalFactor} error={errors.criticalFactor} onChange={(v) => set('criticalFactor', v)} />
      <TextField id="rca-cost" label="Money limit (approved value, optional)" hint="Empty = no cost trigger; finance sets the amount." value={draft.costThreshold} error={errors.costThreshold} onChange={(v) => set('costThreshold', v)} />
      <FixedCostCurrency />
    </>
  );
}
