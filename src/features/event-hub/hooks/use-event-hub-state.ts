import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import { useProductionDayParams } from '@/features/ux-kit/use-url-plant-days';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { BulkTarget, ProductionEventView } from '@/api/v2/types/events';
import { useAuth } from '@/contexts/AuthContext';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import type { EventFilterState } from '../model/event-filters';
import { hasAbsoluteWindow, hasWindowParams, parseEventFilters, toEventSearchParams } from '../model/event-url';
import { readWindowPreference, rememberWindow } from '../model/window-preference';
import { useEventSelection } from './use-event-selection';
import { useWindowClock } from './use-window-clock';

/** Dialogs of the list page; detail, create and edit are routes (`/events/:id`, `/events/new`, …/edit). */
export type EventHubDialog =
  | { kind: 'close'; event: ProductionEventView }
  | { kind: 'code'; event: ProductionEventView }
  | { kind: 'merge' }
  | { kind: 'bulk'; targets?: readonly BulkTarget[] }
  | { kind: 'select-all' }
  | null;

/**
 * Filters live in the URL (shareable, Back restores them). A rolling window is stored as its key
 * (`window=24h`) and resolved from a clock that moves on while the page is open (A-5), so the list keeps
 * showing new stops; a missing window becomes the preset this user last chose in this plant (remembered
 * per browser), else the last 30 days. Selection (merge / bulk coding) and the open dialog stay in memory.
 */
export function useEventHubState() {
  const [params, setParams] = useLatestSearchParams();
  const userId = useAuth().session?.user.id ?? null;
  const tenantId = useV2TenantId();
  const [now, refreshWindow] = useWindowClock(!hasAbsoluteWindow(params));
  const preset = useMemo(() => readWindowPreference(userId, tenantId), [userId, tenantId]);
  const timeZone = usePlantClock().clock?.timeZone;
  const days = useProductionDayParams(params); // date-only bounds: whole production days (1.9 review fix 11)
  const filters = useMemo(() => parseEventFilters(days, now, preset, timeZone), [days, now, preset, timeZone]);
  const selection = useEventSelection();
  const { clearSelection } = selection;
  const [dialog, setDialog] = useState<EventHubDialog>(null);
  const closeDialog = useCallback(() => setDialog(null), []);

  useEffect(() => {
    if (!hasWindowParams(params)) setParams(toEventSearchParams(filters), { replace: true });
  }, [params, filters, setParams]);

  /** One control's change laid onto the address the history holds now (filter race, final review M5). */
  const changeFilters = useCallback(
    (next: EventFilterState) => {
      if (next.windowLabel !== filters.windowLabel) rememberWindow(userId, tenantId, next.windowLabel);
      if (next.relativeWindow && next.relativeWindow !== filters.relativeWindow) refreshWindow();
      setParams((latest) => applyParamChange(latest, toEventSearchParams(filters), toEventSearchParams(next)));
      clearSelection();
    },
    [setParams, filters, userId, tenantId, refreshWindow, clearSelection],
  );

  const resetFilters = useCallback(() => {
    setParams(new URLSearchParams());
    clearSelection();
  }, [setParams, clearSelection]);

  return {
    filters,
    changeFilters,
    resetFilters,
    ...selection,
    dialog,
    openDialog: setDialog,
    closeDialog,
  };
}

export type EventHubState = ReturnType<typeof useEventHubState>;
