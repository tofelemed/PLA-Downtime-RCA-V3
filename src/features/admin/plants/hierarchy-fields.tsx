import { useId } from 'react';
import type { WeekStart } from '@/api/v2/types/administration';
import { Input } from '@/features/ux-kit/controls/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import { Textarea } from '@/components/ui/textarea';
import { isWeekStart, WEEK_START_CHOICES } from '@/features/settings/week-start-choices';
import { WeekendDaysField } from '@/features/settings/weekend-days-field';
import { ReadOnlyField } from '@/features/master-data/components/read-only-field';
import { FormField } from '../shared/form-field';

/** Shown under a read-only code on the edit pages (DECISIONS 2026-10-19). */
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

export interface HierarchyFieldsProps {
  values: HierarchyFieldValues;
  errors: HierarchyFieldErrors;
  set: (patch: Partial<HierarchyFieldValues>) => void;
  /** plants have a time zone */
  plant: boolean;
  /** edit pages: the code is shown, never changed */
  codeReadOnly?: boolean;
  /** why the time zone cannot change (field disabled); null / undefined = editable */
  timezoneLockedReason?: string | null;
  disabled?: boolean;
  /** read-only users see the values as text under their labels */
  asText?: boolean;
}

/** The code in the identifier style (ruling 5). */
const codeText = (code: string) => <span className="font-mono">{code}</span>;

/** The values as text, for users who cannot change this record. */
function HierarchyValues({ values, plant }: Pick<HierarchyFieldsProps, 'values' | 'plant'>) {
  return (
    <>
      <ReadOnlyField label="Code" value={codeText(values.code)} />
      <ReadOnlyField label="Name" value={values.name} />
      {plant && <ReadOnlyField label="Time zone" value={values.timezone} />}
      <div className="sm:col-span-2">
        <ReadOnlyField label="Description" value={values.description} multiline />
      </div>
    </>
  );
}

/** Edit pages: the code as read-only text in monospace, with why it cannot change (ruling 11). */
function ReadOnlyCode({ code }: { code: string }) {
  return (
    <div className="space-y-1">
      <ReadOnlyField label="Code" value={codeText(code)} />
      <p className="text-xs text-muted-foreground">{CODE_IMMUTABLE_HINT}</p>
    </div>
  );
}

/** Code, name, time zone (plants) and description of an organization or plant: create and edit pages. */
export function HierarchyFields(props: HierarchyFieldsProps) {
  return props.asText ? <HierarchyValues values={props.values} plant={props.plant} /> : <EditableHierarchyFields {...props} />;
}

function EditableHierarchyFields({ values, errors, set, plant, codeReadOnly, timezoneLockedReason, disabled }: HierarchyFieldsProps) {
  const ids = { code: useId(), name: useId(), description: useId(), zone: useId() };
  const zoneLocked = Boolean(timezoneLockedReason);
  return (
    <>
      {codeReadOnly ? (
        <ReadOnlyCode code={values.code} />
      ) : (
        <FormField htmlFor={ids.code} label="Code" hint="Short and unique, e.g. HDPE-1." error={errors.code} required>
          <Input id={ids.code} value={values.code} disabled={disabled} className="font-mono" onChange={(e) => set({ code: e.target.value })} />
        </FormField>
      )}
      <FormField htmlFor={ids.name} label="Name" error={errors.name} required>
        <Input id={ids.name} value={values.name} maxLength={255} disabled={disabled} onChange={(e) => set({ name: e.target.value })} />
      </FormField>
      {plant && (
        <div>
          <FormField htmlFor={ids.zone} label="Time zone" hint={timezoneLockedReason || 'Times of this plant are shown in this zone.'} error={errors.timezone} required={!zoneLocked}>
            <Input id={ids.zone} list={`${ids.zone}-zones`} value={values.timezone} placeholder="e.g. Asia/Tehran" disabled={disabled || zoneLocked} onChange={(e) => set({ timezone: e.target.value })} />
          </FormField>
          <ZoneDatalist id={`${ids.zone}-zones`} />
        </div>
      )}
      <div className="sm:col-span-2">
        <FormField htmlFor={ids.description} label="Description" error={errors.description}>
          <Textarea id={ids.description} rows={3} maxLength={2000} value={values.description} disabled={disabled} onChange={(e) => set({ description: e.target.value })} />
        </FormField>
      </div>
    </>
  );
}

export interface PlantWeekFieldsProps {
  weekStart: WeekStart;
  weekendDays: readonly number[];
  set: (patch: { weekStart?: WeekStart; weekendDays?: number[] }) => void;
  weekStartHint: string;
  weekendHint: string;
}

/** A new plant's reporting week (Task 1.6, A26): the required first day of the week and the weekend checkboxes. */
export function PlantWeekFields({ weekStart, weekendDays, set, weekStartHint, weekendHint }: PlantWeekFieldsProps) {
  const id = useId();
  return (
    <>
      <FormField htmlFor={id} label="First day of the week" hint={weekStartHint} required>
        <Select value={weekStart} onValueChange={(value) => isWeekStart(value) && set({ weekStart: value })}>
          <SelectTrigger id={id}><SelectValue /></SelectTrigger>
          <SelectContent>
            {WEEK_START_CHOICES.map((choice) => <SelectItem key={choice.value} value={choice.value}>{choice.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </FormField>
      <WeekendDaysField value={weekendDays} onChange={(days) => set({ weekendDays: days })} required hint={weekendHint} />
    </>
  );
}
