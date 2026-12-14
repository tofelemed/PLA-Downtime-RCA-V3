import { useId } from 'react';
import type { WeekStart } from '@/api/v2/types/administration';
import { Input } from '@/features/ux-kit/controls/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import { Textarea } from '@/components/ui/textarea';
import { isWeekStart, WEEK_START_CHOICES } from '@/features/settings/week-start-choices';
import { WeekendDaysField } from '@/features/settings/weekend-days-field';
import { ReadOnlyField } from '@/features/master-data/components/read-only-field';
import { FormField } from '../shared/form-field';

/** Why the code is read-only on the edit pages (DECISIONS 2026-10-19): the code's hover line. */
export const CODE_IMMUTABLE_HINT = 'Codes can’t change after creation (referenced by history and integrations).';

/** IANA zones the browser knows (`Intl.supportedValuesOf`, ES2022; the lib target here is older). */
const supportedValuesOf = (Intl as unknown as { supportedValuesOf?: (key: 'timeZone') => string[] }).supportedValuesOf;
const ZONES: readonly string[] = supportedValuesOf ? supportedValuesOf('timeZone') : ['UTC'];

/** The zone list as suggestions of a time zone field (`list={id}`): the plant form's and the site dialog's (page 44 ruling 8). */
export function ZoneDatalist({ id }: { id: string }) {
  return <datalist id={id}>{ZONES.map((zone) => <option key={zone} value={zone} />)}</datalist>;
}

export interface HierarchyFieldValues {
  code: string;
  name: string;
  description: string;
  timezone: string;
}

export type HierarchyFieldErrors = Partial<Record<keyof HierarchyFieldValues | 'organizationId' | 'weekStart' | 'weekendDays', string>>;

interface FieldProps {
  values: HierarchyFieldValues;
  errors: HierarchyFieldErrors;
  set: (patch: Partial<HierarchyFieldValues>) => void;
  disabled?: boolean;
}

/** The code in the identifier style (ruling 5). */
const codeText = (code: string) => <span className="font-mono">{code}</span>;

/** Code and name of a new organization or plant: sized to their content, no hint under them (owner 14 Dec 2026). */
export function IdentityFields({ values, errors, set, disabled }: FieldProps) {
  const ids = { code: useId(), name: useId() };
  return (
    <>
      <FormField htmlFor={ids.code} label="Code" error={errors.code} required>
        <Input id={ids.code} value={values.code} placeholder="e.g. HDPE-1" title="Short and unique, e.g. HDPE-1." disabled={disabled} className="w-48 font-mono" onChange={(e) => set({ code: e.target.value })} />
      </FormField>
      <NameField values={values} errors={errors} set={set} disabled={disabled} />
    </>
  );
}

export function NameField({ values, errors, set, disabled }: FieldProps) {
  const id = useId();
  return (
    <FormField htmlFor={id} label="Name" error={errors.name} required>
      <Input id={id} value={values.name} maxLength={255} disabled={disabled} className="w-80 max-w-full" onChange={(e) => set({ name: e.target.value })} />
    </FormField>
  );
}

export function DescriptionField({ values, errors, set, disabled }: FieldProps) {
  const id = useId();
  return (
    <FormField htmlFor={id} label="Description" error={errors.description}>
      <Textarea id={id} rows={3} maxLength={2000} value={values.description} disabled={disabled} className="max-w-xl" onChange={(e) => set({ description: e.target.value })} />
    </FormField>
  );
}

/** A plant's time zone; locked (disabled, the reason on hover) once the plant has data. */
export function TimezoneField({ values, errors, set, disabled, lockedReason }: FieldProps & { lockedReason?: string | null }) {
  const id = useId();
  const locked = Boolean(lockedReason);
  return (
    <div title={lockedReason ?? undefined}>
      <FormField htmlFor={id} label="Time zone" error={errors.timezone} required={!locked}>
        <Input id={id} list={`${id}-zones`} value={values.timezone} placeholder="e.g. Asia/Tehran" disabled={disabled || locked} className="w-64 max-w-full" onChange={(e) => set({ timezone: e.target.value })} />
      </FormField>
      <ZoneDatalist id={`${id}-zones`} />
    </div>
  );
}

/** The values as text, for users who cannot change this record. */
export function HierarchyValues({ values, plant }: { values: HierarchyFieldValues; plant: boolean }) {
  return (
    <>
      <ReadOnlyField label="Code" value={codeText(values.code)} />
      <ReadOnlyField label="Name" value={values.name} />
      {plant && <ReadOnlyField label="Time zone" value={values.timezone} />}
      <ReadOnlyField label="Description" value={values.description} multiline />
    </>
  );
}

/** Edit pages: the code as read-only text in monospace, why it cannot change on hover (ruling 11, owner 14 Dec 2026). */
export function ReadOnlyCode({ code }: { code: string }) {
  return (
    <div title={CODE_IMMUTABLE_HINT}>
      <ReadOnlyField label="Code" value={codeText(code)} />
    </div>
  );
}

export interface PlantWeekFieldsProps {
  weekStart: WeekStart;
  weekendDays: readonly number[];
  set: (patch: { weekStart?: WeekStart; weekendDays?: number[] }) => void;
}

/** A new plant's reporting week (Task 1.6, A26): the required first day of the week and the weekend checkboxes. */
export function PlantWeekFields({ weekStart, weekendDays, set }: PlantWeekFieldsProps) {
  const id = useId();
  return (
    <>
      <FormField htmlFor={id} label="First day of the week" required>
        <Select value={weekStart} onValueChange={(value) => isWeekStart(value) && set({ weekStart: value })}>
          <SelectTrigger id={id} className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            {WEEK_START_CHOICES.map((choice) => <SelectItem key={choice.value} value={choice.value}>{choice.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </FormField>
      <WeekendDaysField value={weekendDays} onChange={(days) => set({ weekendDays: days })} required />
    </>
  );
}
