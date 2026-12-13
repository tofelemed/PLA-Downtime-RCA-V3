import { useId } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { OrganizationView } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { FormPart } from '@/features/ux-kit/form-part';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { StatusIcon } from '@/lib/icons';
import { FormField } from '../shared/form-field';
import { PageGate } from '../shared/page-gate';
import { organizationFormHelp, plantFormHelp } from './form-help';
import { HierarchyEditForm } from './hierarchy-edit-form';
import { HierarchyFields, PlantWeekFields, type HierarchyFieldErrors } from './hierarchy-fields';
import { PlantCalendarFields } from './plant-calendar-fields';
import type { HierarchyFormValues } from './hierarchy-form-model';
import { PLANTS_PAGE } from './plants-page-path';
import { SwitchPlantDialog } from './switch-plant-dialog';
import { useHierarchyForm } from './use-hierarchy-form';

const EYEBROW = 'Configuration';
const WEEK_HINT = 'Weekly trends and reports group the days from it; it can be changed later in Plant settings.';
const WEEKEND_HINT = 'Month close does not count these days as working days; at least one working day stays. Editable in Plant settings.';

type Kind = 'organization' | 'plant';

interface PartProps {
  values: HierarchyFormValues;
  errors: HierarchyFieldErrors;
  set: (patch: Partial<HierarchyFormValues>) => void;
}

/** The organization a new plant belongs to: the ones the user may add plants to; preselected from `?organizationId=`. */
function OrganizationField({ values, errors, set, writable }: PartProps & { writable: readonly OrganizationView[] }) {
  const id = useId();
  return (
    <FormField htmlFor={id} label="Organization" error={errors.organizationId} required>
      <Select value={values.organizationId} onValueChange={(organizationId) => set({ organizationId })}>
        <SelectTrigger id={id}><SelectValue placeholder="Choose the organization" /></SelectTrigger>
        <SelectContent>{writable.map((org) => <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>)}</SelectContent>
      </Select>
    </FormField>
  );
}

/** "Reporting week" (ruling 10, Task 1.6): the first day of the week and the weekend days, the HDPE week pre-selected. */
function WeekPart({ values, set }: Omit<PartProps, 'errors'>) {
  return (
    <FormPart title="Reporting week">
      <PlantWeekFields weekStart={values.weekStart} weekendDays={values.weekendDays} set={set} weekStartHint={WEEK_HINT} weekendHint={WEEKEND_HINT} />
    </FormPart>
  );
}

/** `/setup/plants/organizations/new` and `/setup/plants/new` (was the "Create" dialog of the Admin panel). */
export function HierarchyFormPage({ kind }: { kind: Kind }) {
  const { canManagePlants, isSuperAdmin } = useCapabilities();
  const allowed = kind === 'plant' ? canManagePlants : isSuperAdmin;
  return (
    <PageGate title={kind === 'plant' ? 'Add plant' : 'Add organization'} allowed={allowed} deniedText="Only a super administrator (or the organization’s administrator, for plants) can do this." eyebrow={EYEBROW}>
      <HierarchyForm kind={kind} />
    </PageGate>
  );
}

/**
 * The create form (page 44 rulings 10, 12–14): eyebrow and title, one framed card "Details" with one help; a plant in
 * the parts "Plant" and "Reporting week", an organization in one untitled part; Cancel asks first when something was typed.
 */
function HierarchyForm({ kind }: { kind: Kind }) {
  const plant = kind === 'plant';
  const navigate = useNavigate();
  const form = useHierarchyForm(plant);
  const { create } = form;
  const fields = <HierarchyFields values={form.values} errors={form.errors} set={form.set} plant={plant} />;
  const cancel = async () => {
    if (await form.confirmLeave()) navigate(PLANTS_PAGE);
  };
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title={plant ? 'Add plant' : 'Add organization'} breadcrumbs={false} />
      <Section framed title="Details" help={plant ? plantFormHelp(true) : organizationFormHelp(true)}>
        <div className="max-w-2xl space-y-4">
          {create.alert}
          <form onSubmit={form.submit} className="space-y-4" noValidate>
            {plant ? (
              <FormPart title="Plant">
                <OrganizationField values={form.values} errors={form.errors} set={form.set} writable={form.writable} />
                {fields}
              </FormPart>
            ) : (
              <FormPart>{fields}</FormPart>
            )}
            {plant && <WeekPart values={form.values} set={form.set} />}
            {plant && (
              <FormPart title="Calendar and digits">
                <PlantCalendarFields calendarSystem={form.values.calendarSystem} digits={form.values.digits} set={form.set} />
              </FormPart>
            )}
            <div className="flex gap-2">
              <Button type="submit" disabled={create.busy} aria-busy={create.busy || undefined}>
                {create.busy && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
                {plant ? 'Create plant' : 'Create organization'}
              </Button>
              <Button type="button" variant="outline" onClick={() => void cancel()} disabled={create.busy}>Cancel</Button>
            </div>
          </form>
        </div>
      </Section>
      <SwitchPlantDialog created={create.created} onClose={create.finish} onAddAnother={form.addAnother} />
      {create.dialog}
    </Page>
  );
}

/** Route element of `/setup/plants/organizations/new`. */
export const OrganizationNewPage = () => <HierarchyFormPage kind="organization" />;
/** Route element of `/setup/plants/new`. */
export const PlantNewPage = () => <HierarchyFormPage kind="plant" />;

/** Route element of `/setup/plants/organizations/:organizationId/edit`. */
export function OrganizationEditPage() {
  const { organizationId = '' } = useParams();
  return <HierarchyEditForm kind="organization" id={organizationId} />;
}

/** Route element of `/setup/plants/:plantId/edit`. */
export function PlantEditPage() {
  const { plantId = '' } = useParams();
  return <HierarchyEditForm kind="plant" id={plantId} />;
}
