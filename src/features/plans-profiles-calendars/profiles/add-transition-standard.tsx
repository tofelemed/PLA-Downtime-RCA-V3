import { useState } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { FormDialog } from '../components/form-dialog';
import { UnitAddButton } from '../components/unit-add-button';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { useUnitParam } from '../hooks/use-unit-param';
import { TransitionStandardForm } from './transition-standard-form';

/**
 * "Add transition standard" in the card head, for the unit chosen in `?unitId=` (profile writers only); disabled with
 * "Choose a unit first." while none is chosen (page 53 ruling 7).
 */
export function AddTransitionStandard() {
  const { canWriteProfiles } = useCapabilities();
  const refs = usePlanningRefs();
  const [unitId] = useUnitParam();
  const [adding, setAdding] = useState(false);
  if (!canWriteProfiles) return null;
  return (
    <>
      <UnitAddButton label="Add transition standard" testId="transition-standard-new" unitId={unitId} onClick={() => setAdding(true)} />
      {unitId && (
        <FormDialog open={adding} onOpenChange={setAdding} title="Add transition standard" info="A draft entry of the grade-transition matrix; another manager approver approves it." wide testId="transition-standard-dialog">
          <TransitionStandardForm unitId={unitId} productOptions={refs.productOptions} timezone={refs.timezone} onDone={() => setAdding(false)} />
        </FormDialog>
      )}
    </>
  );
}
