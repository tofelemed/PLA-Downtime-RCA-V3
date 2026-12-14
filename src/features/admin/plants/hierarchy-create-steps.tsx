import { useId, type ReactNode } from 'react';
import type { OrganizationView } from '@/api/v2/types/administration';
import { weekStartLabel } from '@/features/settings/week-start-choices';
import { weekendWords } from '@/features/settings/weekend-days';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import type { FormStep } from '@/features/ux-kit/step-form';
import { FormField } from '../shared/form-field';
import { DescriptionField, IdentityFields, PlantWeekFields, TimezoneField, type HierarchyFieldErrors } from './hierarchy-fields';
import type { HierarchyFormValues } from './hierarchy-form-model';
import { CALENDARS, DIGITS, PlantCalendarFields } from './plant-calendar-fields';
import type { HierarchyForm } from './use-hierarchy-form';

/** The fields each step holds: a step's Next waits for their checks; a refusal sends the form back to the first step with one. */
const STEP_FIELDS: Readonly<Record<string, ReadonlyArray<keyof HierarchyFieldErrors>>> = {
  identity: ['organizationId', 'code', 'name', 'description'],
  clock: ['timezone', 'weekStart', 'weekendDays'],
};

const STEP_CLASS = 'flex flex-col gap-4';

/** The step's first failing check (its Next stays closed with it); null when the step is complete. */
function blockedOf(checks: HierarchyFieldErrors, step: string): string | null {
  const field = STEP_FIELDS[step]?.find((key) => checks[key]);
  return field ? (checks[field] ?? null) : null;
}

/** The step a refused save returns to: the first holding a marked field, else the first. */
export function stepOfErrors(errors: HierarchyFieldErrors, keys: readonly string[]): number {
  const index = keys.findIndex((key) => STEP_FIELDS[key]?.some((field) => errors[field]));
  return Math.max(index, 0);
}

/** The organization a new plant belongs to: the ones the user may add plants to; preselected from `?organizationId=`. */
function OrganizationField({ form }: { form: HierarchyForm }) {
  const id = useId();
  return (
    <FormField htmlFor={id} label="Organization" error={form.errors.organizationId} required>
      <Select value={form.values.organizationId} onValueChange={(organizationId) => form.set({ organizationId })}>
        <SelectTrigger id={id} className="w-72 max-w-full"><SelectValue placeholder="Choose the organization" /></SelectTrigger>
        <SelectContent>{form.writable.map((org) => <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>)}</SelectContent>
      </Select>
    </FormField>
  );
}

function IdentityStep({ form, plant }: { form: HierarchyForm; plant: boolean }) {
  const disabled = form.create.busy;
  return (
    <div className={STEP_CLASS}>
      {plant && <OrganizationField form={form} />}
      <IdentityFields values={form.values} errors={form.errors} set={form.set} disabled={disabled} />
      <DescriptionField values={form.values} errors={form.errors} set={form.set} disabled={disabled} />
    </div>
  );
}

/** Location and clock (owner 14 Dec 2026): the time zone, the calendar and digits, the week start and the weekend days. */
function ClockStep({ form }: { form: HierarchyForm }) {
  return (
    <div className={STEP_CLASS}>
      <TimezoneField values={form.values} errors={form.errors} set={form.set} disabled={form.create.busy} />
      <PlantCalendarFields calendarSystem={form.values.calendarSystem} digits={form.values.digits} set={form.set} />
      <PlantWeekFields weekStart={form.values.weekStart} weekendDays={form.values.weekendDays} set={form.set} />
    </div>
  );
}

interface Fact {
  label: string;
  value: ReactNode;
}

const labelIn = (choices: ReadonlyArray<{ value: string; label: string }>, value: string) => choices.find((choice) => choice.value === value)?.label ?? value;

function plantFacts(values: HierarchyFormValues, organizations: readonly OrganizationView[]): Fact[] {
  return [
    { label: 'Organization', value: organizations.find((org) => org.id === values.organizationId)?.name ?? 'Not chosen' },
    { label: 'Time zone', value: values.timezone },
    { label: 'Calendar', value: labelIn(CALENDARS, values.calendarSystem) },
    { label: 'Digits', value: labelIn(DIGITS, values.digits) },
    { label: 'Week starts', value: weekStartLabel(values.weekStart) },
    { label: 'Weekend', value: weekendWords(values.weekendDays) },
  ];
}

/** What the form will save, as entered, in short "label: value" facts. */
function ReviewStep({ form, plant }: { form: HierarchyForm; plant: boolean }) {
  const { values } = form;
  const own: Fact[] = [
    { label: 'Code', value: <span className="font-mono">{values.code}</span> },
    { label: 'Name', value: values.name.trim() },
    ...(values.description.trim() ? [{ label: 'Description', value: values.description.trim() }] : []),
  ];
  const facts = plant ? [...own, ...plantFacts(values, form.writable)] : own;
  return (
    <dl className="grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2" data-testid="hierarchy-review">
      {facts.map((fact) => (
        <div key={fact.label} className="flex min-w-0 gap-1.5">
          <dt className="text-muted-foreground">{fact.label}:</dt>
          <dd className="min-w-0 break-words">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The create form's steps (owner 14 Dec 2026): a plant's identity, its location and clock, then the review; an
 * organization's identity, then the review. Each step's Next stays closed, saying why, until its fields pass the form's
 * own checks; the review's Save waits for all of them.
 */
export function hierarchyCreateSteps(form: HierarchyForm, plant: boolean): FormStep[] {
  const anyCheck = Object.values(form.checks).find(Boolean) ?? null;
  const identity: FormStep = { key: 'identity', label: 'Identity', content: <IdentityStep form={form} plant={plant} />, blockedReason: blockedOf(form.checks, 'identity') };
  const clock: FormStep = { key: 'clock', label: 'Location & clock', content: <ClockStep form={form} />, blockedReason: blockedOf(form.checks, 'clock') };
  const review: FormStep = { key: 'review', label: 'Review', content: <ReviewStep form={form} plant={plant} />, blockedReason: anyCheck };
  return plant ? [identity, clock, review] : [identity, review];
}
