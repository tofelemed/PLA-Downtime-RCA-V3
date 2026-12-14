import { useId } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { ActionIcon } from '@/lib/icons';

export interface UnitAddButtonProps {
  label: string;
  testId: string;
  /** the unit chosen in the band; without one the button is disabled and says why (page 53 rulings 7, 8) */
  unitId: string;
  onClick: () => void;
}

const NO_UNIT = 'Choose a unit first.';

/** A card head's add button for the chosen unit: disabled with "Choose a unit first." on hover while none is chosen. */
export function UnitAddButton({ label, testId, unitId, onClick }: UnitAddButtonProps) {
  const reasonId = useId();
  const reason = unitId ? null : NO_UNIT;
  return (
    <>
      <Button size="sm" className="whitespace-nowrap" onClick={onClick} disabled={!unitId} aria-describedby={reason ? reasonId : undefined} data-testid={testId}>
        <ActionIcon.add aria-hidden="true" />
        {label}
      </Button>
      <DisabledReason id={reasonId} reason={reason} />
    </>
  );
}
