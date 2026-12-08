import { useCallback, useMemo, useState } from 'react';
import type { ProductionEventView } from '@/api/v2/types/events';
import { isProductionLoss } from '../model/production-loss';

/** The ticked rows of the Event Hub list (merge / bulk coding); kept in memory, not in the URL. */
export function useEventSelection() {
  const [selected, setSelected] = useState<ReadonlyMap<string, ProductionEventView>>(new Map());

  const toggle = useCallback((event: ProductionEventView, checked: boolean) => {
    setSelected((current) => {
      const next = new Map(current);
      if (checked) next.set(event.id, event);
      else next.delete(event.id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => setSelected(new Map()), []);

  /** E-6: one event leaves the selection (after a single-row command moved its row version on). */
  const deselect = useCallback((eventId: string) => {
    setSelected((current) => {
      if (!current.has(eventId)) return current;
      const next = new Map(current);
      next.delete(eventId);
      return next;
    });
  }, []);

  /** FE-07: tick or untick every listed row at once (the rows loaded so far). */
  const toggleMany = useCallback((events: readonly ProductionEventView[], checked: boolean) => {
    setSelected((current) => {
      const next = new Map(current);
      for (const event of events) {
        if (checked) next.set(event.id, event);
        else next.delete(event.id);
      }
      return next;
    });
  }, []);

  const selectedEvents = useMemo(() => [...selected.values()], [selected]);
  const selectedIds = useMemo(() => new Set(selected.keys()), [selected]);
  const sameUnit = selectedEvents.length > 1 && selectedEvents.every((event) => event.unitId === selectedEvents[0].unitId);
  const hasProductionLoss = selectedEvents.some(isProductionLoss);
  return useMemo(
    () => ({ selectedIds, selectedEvents, canMerge: sameUnit && !hasProductionLoss, hasProductionLoss, toggle, toggleMany, clearSelection, deselect }),
    [selectedIds, selectedEvents, sameUnit, hasProductionLoss, toggle, toggleMany, clearSelection, deselect],
  );
}
