import { useMemo } from 'react';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { DelegableRole } from '@/api/v2/types/role-delegations';
import { NativeSelect } from '@/features/integration-console/components/native-select';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { roleLabel } from '@/features/ux-kit/labels/role-labels';
import type { DelegationFormModel } from './use-delegation-form';

interface PartProps {
  model: DelegationFormModel;
  isAdmin: boolean;
  userId: string;
}

/** "Hands over": an administrator chooses among the holders of a delegable role; a holder hands over their own role, shown as text. */
function DelegatorField({ model, isAdmin, userId }: PartProps) {
  if (!isAdmin) {
    return (
      <div className="space-y-1">
        <p className="text-sm font-medium">Hands over</p>
        <p className="flex h-8 items-center text-[13px]" data-testid="delegation-delegator-text">
          {model.people.find((person) => person.value === userId)?.label ?? 'You'}
        </p>
      </div>
    );
  }
  return (
    <FormField id="delegator" label="Hands over" required>
      <NativeSelect id="delegator" testId="delegation-delegator" size="form" value={model.draft.delegatorId} onChange={(delegatorId) => model.set({ delegatorId })} options={model.holders} placeholder="Choose a person" />
    </FormField>
  );
}

/** Who: the person handing over and the delegate (active members but the person handing over). */
export function WhoPart(props: PartProps) {
  const { model } = props;
  return (
    <FormPart title="Who">
      <DelegatorField {...props} />
      <FormField id="delegate" label="To (delegate)" required>
        <NativeSelect
          id="delegate"
          testId="delegation-delegate"
          size="form"
          value={model.draft.delegateId}
          onChange={(delegateId) => model.set({ delegateId })}
          options={model.people.filter((person) => person.value !== model.draft.delegatorId)}
          placeholder="Choose a person"
        />
      </FormField>
    </FormPart>
  );
}

/** The Role field's line: why it waits (an administrator has not chosen who hands over), or that it is the only one. */
function roleHint(model: DelegationFormModel, isAdmin: boolean): string | undefined {
  if (isAdmin && !model.draft.delegatorId) return 'Choose who hands over first.';
  if (!isAdmin && model.roleOptions.length === 1) return 'The only delegable role you hold here.';
  return undefined;
}

/** What: a delegable role the person handing over holds (ruling 9), for the whole plant or one unit. */
export function WhatPart({ model, isAdmin }: Omit<PartProps, 'userId'>) {
  const units = useUnits();
  const unitOptions = useMemo(() => flattenPages(units.data?.pages).map((unit) => ({ value: unit.id, label: unit.name })), [units.data]);
  const roleOptions = model.roleOptions.map((role) => ({ value: role, label: roleLabel(role) }));
  return (
    <FormPart title="What">
      <FormField id="delegation-role" label="Role" hint={roleHint(model, isAdmin)} required>
        <NativeSelect id="delegation-role" testId="delegation-role" size="form" value={model.draft.role} onChange={(role) => model.set({ role: role as DelegableRole })} options={roleOptions} disabled={roleOptions.length === 0} />
      </FormField>
      <FormField id="delegation-unit" label="Where">
        <NativeSelect id="delegation-unit" testId="delegation-unit" size="form" value={model.draft.unitId} onChange={(unitId) => model.set({ unitId })} placeholder="The whole plant" options={unitOptions} />
      </FormField>
    </FormPart>
  );
}
