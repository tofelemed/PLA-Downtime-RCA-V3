import { useCallback, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { Button } from '@/features/ux-kit/controls/button';
import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';
import { useCapabilities } from '@/features/auth/use-capabilities';
import type { DataTableEmpty } from '@/features/ux-kit/data-table';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ActionIcon } from '@/lib/icons';
import { CurrentStopsPanel } from './components/current-stops-panel';
import { EventHubBand } from './components/event-hub-band';
import { EventListDialogs } from './components/event-list-dialogs';
import { EventListCard } from './components/event-list-card';
import { EventsReadOnlyHint } from './components/events-read-only-hint';
import { SelectionToolbar } from './components/selection-toolbar';
import { WindowFiguresCard } from './components/window-figures-card';
import { EventHubFrame } from './event-hub-frame';
import { useEventHubState, type EventHubState } from './hooks/use-event-hub-state';
import { isNarrowed, isToCodeFilters, selectionQuery, toEventQuery, type EventFilterState, type EventSort } from './model/event-filters';
import { eventListHelp } from './model/event-hub-help';
import { NO_EVENTS, NO_EVENTS_IN_WINDOW } from './model/event-list-empty';

/**
 * Event Hub (plan 3.2; page 29): the band (server filters in the URL), Window figures, current stops and the paged event
 * list (rows open `/events/:id`) with merge / bulk coding of selected rows. No browser-side rules, KPIs or demo data;
 * read-only roles see no event command.
 */
export function EventHubPage() {
  return (
    <EventHubFrame>
      <EventHubScreen />
    </EventHubFrame>
  );
}

const TO_CODE_EMPTY = { title: 'Nothing to code', text: 'All stops in this window are coded.' };
const TO_CODE_EMPTY_DECLARED = { title: 'Nothing to code', text: 'All production loss days in this window are coded.' };

/** The empty list's words (page 29 ruling 19): the To code texts, else whether a filter narrows the window's events. */
function emptyOf(filters: EventFilterState, declared: boolean): DataTableEmpty {
  if (isToCodeFilters(filters, declared)) return declared ? TO_CODE_EMPTY_DECLARED : TO_CODE_EMPTY;
  return isNarrowed(filters) ? NO_EVENTS : NO_EVENTS_IN_WINDOW;
}

/** New event (writers; one chosen unit prefills it, and the list's address is its way back), else the read-only badge. */
function NewEventOrReadOnly({ unitIds }: { unitIds: readonly string[] }) {
  const { canWriteEvents } = useCapabilities();
  const location = useLocation();
  if (!canWriteEvents) return <EventsReadOnlyHint />;
  const single = unitIds.length === 1 ? `?unitId=${unitIds[0]}` : '';
  return (
    <Button asChild size="sm" data-testid="new-event">
      <Link to={`/events/new${single}`} state={{ listSearch: `${location.pathname}${location.search}` }}>
        <ActionIcon.add aria-hidden className="mr-1 h-4 w-4" />
        New event
      </Link>
    </Button>
  );
}

/** The Events card head (ruling 10): the selection toolbar (writers), then New event or the read-only badge. */
function ListActions({ hub }: { hub: EventHubState }) {
  const { canWriteEvents } = useCapabilities();
  return (
    <>
      {canWriteEvents && <SelectionToolbar hub={hub} />}
      <NewEventOrReadOnly unitIds={hub.filters.unitIds} />
    </>
  );
}

/**
 * The basis of the chosen scope (F10, 4.10b): declared (production loss days) when the one unit is, or when some unit
 * of the plant is for several; day grain (no window under a day) only for one unit accounted per day today.
 */
function useScopeBasis(unitIds: readonly string[]) {
  const mode = useLossAccountingMode(unitIds.length === 1 ? unitIds[0] : undefined);
  return { declared: mode.perUnit ? mode.anyDeclared : mode.isDeclared, dayGrain: mode.isDay };
}

function EventHubScreen() {
  const { canWriteEvents } = useCapabilities();
  const hub = useEventHubState();
  const { filters, changeFilters, openDialog } = hub;
  const query = useMemo(() => toEventQuery(filters), [filters]);
  const { declared, dayGrain } = useScopeBasis(filters.unitIds);
  const sort = useMemo(() => ({ value: filters.sort, onChange: (next: EventSort) => changeFilters({ ...filters, sort: next }) }), [filters, changeFilters]);
  const selection = useMemo(
    () => (canWriteEvents ? { selectedIds: hub.selectedIds, toggle: hub.toggle, toggleMany: hub.toggleMany } : undefined),
    [canWriteEvents, hub.selectedIds, hub.toggle, hub.toggleMany],
  );
  const openCode = useCallback((event: ProductionEventView) => openDialog({ kind: 'code', event }), [openDialog]);
  return (
    <Page width="wide">
      <div data-testid="event-hub-v2" className="space-y-6">
        <PageHeader eyebrow="Daily operations" title="Event Hub" />
        <EventHubBand filters={filters} onChange={changeFilters} onReset={hub.resetFilters} />
        <WindowFiguresCard filters={filters} declared={declared} />
        <CurrentStopsPanel unitIds={filters.unitIds} onClose={(event) => openDialog({ kind: 'close', event })} onCode={openCode} />
        <EventListCard
          query={query}
          selection={selection}
          onCode={canWriteEvents ? openCode : undefined}
          sort={sort}
          empty={emptyOf(filters, declared)}
          actions={<ListActions hub={hub} />}
          help={eventListHelp({ declared, dayGrain })}
        />
        <HubDialogs hub={hub} />
      </div>
    </Page>
  );
}

function HubDialogs({ hub }: { hub: EventHubState }) {
  return (
    <EventListDialogs
      dialog={hub.dialog}
      selectedEvents={hub.selectedEvents}
      onClose={hub.closeDialog}
      onSettled={hub.clearSelection}
      onEventChanged={hub.deselect}
      selection={selectionQuery(hub.filters)}
      onOpen={hub.openDialog}
    />
  );
}
