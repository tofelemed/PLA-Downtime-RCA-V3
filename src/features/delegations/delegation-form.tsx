import { useId } from 'react';
import { useCreateDelegation } from '@/api/v2/queries/role-delegations';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { AdminDialog } from '@/features/admin/shared/admin-dialog';
import { PlantDateTimeField } from '@/features/plans-profiles-calendars/components/plant-date-time-field';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { plantLocalToUtc, utcToPlantLocal } from '@/lib/dates';
import { WhatPart, WhoPart } from './delegation-fields';
import { delegationFormHelp } from './model/delegations-help';
import { toInput } from './model/delegation-draft';
import { useDelegationForm, type DelegationFormModel } from './use-delegation-form';

export interface DelegationFormProps {
  /** a plant administrator records for anyone; a role holder only for themselves */
  isAdmin: boolean;
  userId: string;
  timezone: string;
  onDone: () => void;
}

/** The plant-format date-time field over the draft's ISO instants (X23 / X25): plant wall clock in, UTC out. */
function InstantField({ id, label, value, timezone, error, onChange }: { id: string; label: string; value: string | null; timezone: string; error?: string; onChange: (iso: string | null) => void }) {
  return (
    <PlantDateTimeField id={id} label={label} value={value ? utcToPlantLocal(value, timezone) : ''} timezone={timezone} error={error} required onChange={(local) => onChange(local ? plantLocalToUtc(local, timezone) : null)} />
  );
}

/** When (at most 90 days, the plant's zone and calendar) and Why (the reason every holder reads). */
function WhenWhyParts({ model, timezone }: { model: DelegationFormModel; timezone: string }) {
  const { draft, set, errors } = model;
  return (
    <>
      <FormPart title="When">
        <InstantField id="delegation-from" label="From" value={draft.validFrom} timezone={timezone} onChange={(validFrom) => set({ validFrom })} />
        <InstantField id="delegation-until" label="Until (at most 90 days)" value={draft.validUntil} timezone={timezone} error={errors.validUntil} onChange={(validUntil) => set({ validUntil })} />
      </FormPart>
      <FormPart title="Why">
        <FormField id="delegation-reason" label="Reason" required className="sm:col-span-2">
          <Input id="delegation-reason" data-testid="delegation-reason" value={draft.reason} onChange={(e) => set({ reason: e.target.value })} />
        </FormField>
      </FormPart>
    </>
  );
}

/**
 * SME R1 / R6: hand an approval role to a delegate for a limited time (at most 90 days) — plant-wide or for one unit,
 * with the reason — in a dialog of titled parts Who · What · When · Why at 40 px (page 61 ruling 8). Only roles the
 * person handing over holds are offered; the interval is checked before sending; the server checks everything again.
 */
export function DelegationForm({ isAdmin, userId, timezone, onDone }: DelegationFormProps) {
  const tenantId = useV2TenantId();
  const create = useCreateDelegation();
  const model = useDelegationForm(isAdmin, userId);
  const reasonId = useId();
  const submit = () => {
    if (model.blocked || !tenantId) return;
    void create.submit(toInput(model.draft, tenantId)).then(onDone).catch(() => undefined);
  };
  const footer = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <DisabledReason id={reasonId} reason={model.blocked} />
      <Button variant="outline" onClick={onDone} disabled={create.isPending}>
        Cancel
      </Button>
      <Button data-testid="delegation-save" disabled={Boolean(model.blocked) || create.isPending} aria-describedby={model.blocked ? reasonId : undefined} onClick={submit}>
        Delegate
      </Button>
    </div>
  );
  return (
    <AdminDialog open onOpenChange={(open) => !open && onDone()} title="New delegation" help={delegationFormHelp()} size="lg" footer={footer} testId="delegation-form">
      <div className="space-y-4">
        <WhoPart model={model} isAdmin={isAdmin} userId={userId} />
        <WhatPart model={model} isAdmin={isAdmin} />
        <WhenWhyParts model={model} timezone={timezone} />
      </div>
      {create.error ? <FriendlyErrorAlert error={create.error} /> : null}
    </AdminDialog>
  );
}
