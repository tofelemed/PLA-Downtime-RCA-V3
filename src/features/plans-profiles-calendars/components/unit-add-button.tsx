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

/** A card head's add button for the chosen unit: disabled with "Choose a unit first." beside it while none is chosen. */
export function UnitAddButton({ label, testId, unitId, onClick }: UnitAddButtonProps) {
  const reasonId = useId();
  const reason = unitId ? null : NO_UNIT;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button size="sm" className="whitespace-nowrap" onClick={onClick} disabled={!unitId} aria-describedby={reason ? reasonId : undefined} data-testid={testId}>
        <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
        {label}
      </Button>
      <DisabledReason id={reasonId} reason={reason} />
    </span>
  );
}
