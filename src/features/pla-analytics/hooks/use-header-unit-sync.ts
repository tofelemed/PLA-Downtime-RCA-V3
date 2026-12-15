import { useEffect, useRef } from 'react';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';

interface HeaderNode {
  tenantId: string | null;
  unitId: string | null;
}

/**
 * The header hierarchy drives the page's units live (owner 13 Dec 2026: "on change, not on refresh"). On arrival the
 * header unit fills an empty units filter (a shared link's units stay); later, choosing a unit in the header shows that
 * unit, clearing it shows every unit, and a plant switch drops the old plant's units. The band stays editable.
 * `fillOnArrival: false` for a page whose scope already starts from the header unit (`useHeaderUnitStart`). The header
 * selection loading in after the page opened is still the arrival, not a plant switch: a link's units stay.
 */
export function useHeaderUnitSync(hasUnits: boolean, onUnits: (unitIds: string[]) => void, fillOnArrival = true) {
  const { selection } = usePlantSelection();
  const tenantId = selection?.tenant?.id ?? null;
  const unitId = selection?.unit?.id ?? null;
  const previous = useRef<HeaderNode | null>(null);
  const fillAtArrival = useRef(fillOnArrival && !hasUnits);
  useEffect(() => {
    const before = previous.current;
    previous.current = { tenantId, unitId };
    if (before === null || before.tenantId === null) {
      if (unitId && fillAtArrival.current) onUnits([unitId]);
      return;
    }
    if (before.tenantId !== tenantId || before.unitId !== unitId) onUnits(unitId ? [unitId] : []);
  }, [tenantId, unitId, onUnits]);
}
