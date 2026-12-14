import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import type { BulkTarget, ProductionEventView } from '@/api/v2/types/events';
import { useGlobalWindow, usePlantMonthClock, windowSignature } from '@/features/ux-kit/global-window';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useProductionDayParams } from '@/features/ux-kit/use-url-plant-days';
import type { EventFilterState } from '../model/event-filters';
import { hasAbsoluteWindow, hasPageWindow, parseEventFilters, toEventSearchParams } from '../model/event-url';
import { withHeaderWindow, withoutPageWindow } from '../model/header-window';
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

type SetParams = ReturnType<typeof useLatestSearchParams>[1];

/** A header change (preset or custom range) drops the page's own window, as on Reports: the header and the page never disagree. */
function useHeaderChangeDropsPageWindow(headerKey: string, setParams: SetParams) {
  const previous = useRef(headerKey);
  useEffect(() => {
    if (previous.current === headerKey) return;
    previous.current = headerKey;
    setParams((latest) => (hasPageWindow(latest) ? withoutPageWindow(latest) : latest), { replace: true });
  }, [headerKey, setParams]);
}

/**
 * The list's filters from the URL (shareable, Back restores them) under the header's window (owner P01 D2), unless the
 * URL names the page's own window (a shift, a drill link), which overrides it here. A rolling window is
 * resolved from a clock that moves on while the page is open (A-5), so the list keeps showing new stops.
 */
function useHubFilters() {
  const [params, setParams] = useLatestSearchParams();
  const { key, offset, custom } = useGlobalWindow();
  const [now, refreshWindow] = useWindowClock(!hasAbsoluteWindow(params));
  const timeZone = usePlantClock().clock?.timeZone;
  const monthClock = usePlantMonthClock();
  const days = useProductionDayParams(params); // date-only bounds: whole production days (1.9 review fix 11)
  const pageWindow = hasPageWindow(params);
  const filters = useMemo(() => {
    const parsed = parseEventFilters(days, now, undefined, timeZone);
    return pageWindow ? parsed : withHeaderWindow(parsed, { key, offset, custom }, now, monthClock);
  }, [days, now, timeZone, pageWindow, key, offset, custom, monthClock]);
  useHeaderChangeDropsPageWindow(windowSignature({ key, offset, custom }), setParams);
  return { filters, pageWindow, setParams, refreshWindow };
}

/** The Event Hub list page: filters (URL), selection (merge / bulk coding) and the open dialog (memory). */
export function useEventHubState() {
  const { filters, pageWindow, setParams, refreshWindow } = useHubFilters();
  const selection = useEventSelection();
  const { clearSelection } = selection;
  const [dialog, setDialog] = useState<EventHubDialog>(null);
  const closeDialog = useCallback(() => setDialog(null), []);

  /** One control's change laid onto the address the history holds now (filter race, final review M5). */
  const changeFilters = useCallback(
    (next: EventFilterState) => {
      if (next.relativeWindow && next.relativeWindow !== filters.relativeWindow) refreshWindow();
      setParams((latest) => applyParamChange(latest, toEventSearchParams(filters), toEventSearchParams(next)));
      clearSelection();
    },
    [setParams, filters, refreshWindow, clearSelection],
  );

  const resetFilters = useCallback(() => {
    setParams(new URLSearchParams());
    clearSelection();
  }, [setParams, clearSelection]);

  /** "Clear dates ×": the header's window applies again. */
  const clearPageWindow = useCallback(() => {
    setParams((latest) => withoutPageWindow(latest));
    clearSelection();
  }, [setParams, clearSelection]);

  return { filters, changeFilters, resetFilters, pageWindow, clearPageWindow, ...selection, dialog, openDialog: setDialog, closeDialog };
}

export type EventHubState = ReturnType<typeof useEventHubState>;
