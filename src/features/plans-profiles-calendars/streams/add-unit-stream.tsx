import { useState } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { FormDialog } from '../components/form-dialog';
import { UnitAddButton } from '../components/unit-add-button';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { useUnitParam } from '../hooks/use-unit-param';
import { UnitStreamForm } from './unit-stream-form';

/**
 * "Add stream" in the card head, for the unit chosen in `?unitId=` (profile writers only); disabled with "Choose a unit
 * first." while none is chosen (page 53 ruling 8).
 */
export function AddUnitStream() {
  const { canWriteProfiles } = useCapabilities();
  const refs = usePlanningRefs();
  const [unitId] = useUnitParam();
  const [adding, setAdding] = useState(false);
  if (!canWriteProfiles) return null;
  return (
    <>
      <UnitAddButton label="Add stream" testId="unit-stream-new" unitId={unitId} onClick={() => setAdding(true)} />
      {unitId && (
        <FormDialog open={adding} onOpenChange={setAdding} title="Add stream" info="A draft stream of this unit; another manager approver approves it." testId="unit-stream-dialog">
          <UnitStreamForm unitId={unitId} timezone={refs.timezone} onDone={() => setAdding(false)} />
        </FormDialog>
      )}
    </>
  );
}
