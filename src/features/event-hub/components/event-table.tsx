import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { ProductionEventFilters } from '@/api/v2/queries/production-events';
import type { QueryParams } from '@/api/v2/request-url';
import { usePagedQuery } from '@/api/v2/queries/use-paged-query';
import type { ProductionEventView } from '@/api/v2/types/events';
import { DataTable, type DataTableEmpty } from '@/features/ux-kit/data-table';
import { EmptyMessage } from '@/features/ux-kit/data-table/data-table-states';
import { useAssetNames } from '@/features/ux-kit/labels';
import { useReportLook } from '@/features/ux-kit/report-look';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference } from '@/lib/dates';
import { NO_EVENTS } from '../model/event-list-empty';
import { listDateTime } from '../model/list-date';
import { isProductionLoss } from '../model/production-loss';
import { useDeclaredScope } from '../hooks/use-declared-scope';
import { usePlantFormat } from '../hooks/use-plant-format';
import { usePrefetchEvent } from '../hooks/use-prefetch-event';
import { useEventHubEnv } from '../use-event-hub-env';
import { eventColumns, type EventColumnContext } from './event-columns';
import { eventNarrowColumns } from './event-stacked-column';
import { stopListColumns } from './stop-list-columns';

export interface EventTableProps {
  caption: string;
  /** server filters of the list (the pager sets `limit`) */
  query: ProductionEventFilters;
  selection?: EventColumnContext['selection'];
  onCode?: EventColumnContext['onCode'];
  /** stop lists: Close stop on ongoing rows (event writers only) */
  onClose?: EventColumnContext['onClose'];
  /** E-1: start-time order toggle (absent: no toggle) */
  sort?: EventColumnContext['sort'];
  empty?: DataTableEmpty;
  testId?: string;
  /** opt-in (page 14): a list of stops only — the stop-list columns, stacked below 640 px, never the declared tonnes */
  stopList?: boolean;
}


function useEventPages(query: ProductionEventFilters, timezone: string) {
  const { from, to, unitIds, limit: _limit, ...rest } = query;
  return usePagedQuery<ProductionEventView>({
    resource: 'production-events',
    path: '/production-events',
    query: query as QueryParams,
    key: { scope: { unitIds }, window: { from, to, tz: timezone }, filters: rest },
  });
}

/** The Start column's words (page 14 ruling 7): "29 Oct 09:30", with the year when the window is not of this plant year. */
function useListDateTime(query: ProductionEventFilters, timeZone: string) {
  const pref = useCalendarPreference();
  const [now] = useState(() => new Date().toISOString());
  return useMemo(() => listDateTime({ from: query.from, to: query.to }, { timeZone, ...pref }, now), [query.from, query.to, timeZone, pref, now]);
}

interface ListFacts {
  rows: readonly ProductionEventView[];
  listSearch: string;
  prefetch: (id: string) => void;
}

/** What the columns need: names, the plant's date words, the declared mode and, on stop lists, what the band fixed. */
function useColumnContext({ query, selection, onCode, onClose, sort, stopList = false }: EventTableProps, { rows, listSearch, prefetch }: ListFacts): EventColumnContext {
  const env = useEventHubEnv();
  const assets = useAssetNames();
  const { date } = usePlantFormat();
  const dateTime = useListDateTime(query, env.timezone);
  const declaredScope = useDeclaredScope(query.unitIds ?? []);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const extraWide = useMediaQuery('(min-width: 1280px)', true);
  // below 640 px a row stacks: page 14's stop lists and, page 29 ruling 18, the Event Hub list
  const narrow = !wide;
  // 640–1279 px: the Event Hub folds Source and the state chips into Kind and wraps the declared parts (fix rounds 1 and 2 of 29.3)
  const midWidth = wide && !extraWide;
  // a stop carries no declared tonnes (only production-loss events do): never the three empty columns on a stop list
  const declared = !stopList && (declaredScope || rows.some(isProductionLoss));
  const oneUnit = query.unitIds?.length === 1 || env.units.length === 1;
  const oneClass = query.scheduleClasses?.length === 1;
  return useMemo<EventColumnContext>(
    () => ({ unitName: env.unitName, reasonName: env.reasonName, assetName: assets.nameOf, dateTime, date, declared, listSearch, prefetch, selection, rows, onCode, onClose, sort, stopList, oneUnit, oneClass, narrow, midWidth }),
    [env.unitName, env.reasonName, assets.nameOf, dateTime, date, declared, listSearch, prefetch, selection, rows, onCode, onClose, sort, stopList, oneUnit, oneClass, narrow, midWidth],
  );
}

function ListEmpty({ empty, testId }: { empty: DataTableEmpty; testId: string }) {
  return (
    <div data-testid={testId} className="rounded-md border px-4 py-10">
      <EmptyMessage empty={empty} />
    </div>
  );
}

/** Production events as a server-paged table: 20 per page, keyset pages, rows open `/events/:id`. */
export function EventTable(props: EventTableProps) {
  const { caption, query, empty, testId = 'event-list', stopList = false } = props;
  const env = useEventHubEnv();
  const look = useReportLook();
  const navigate = useNavigate();
  const location = useLocation();
  const { prefetch, seed } = usePrefetchEvent();
  const paged = useEventPages(query, env.timezone);
  const listSearch = `${location.pathname}${location.search}`;
  const context = useColumnContext(props, { rows: paged.rows, listSearch, prefetch });
  const columns = useMemo(() => (stopList ? stopListColumns(context) : context.narrow ? eventNarrowColumns(context) : eventColumns(context)), [context, stopList]);
  const shownEmpty = empty ?? NO_EVENTS;
  // the report look would say "No data for these dates": the list keeps its own message
  if (look && paged.rows.length === 0 && !paged.status.isLoading && !paged.status.isError) return <ListEmpty empty={shownEmpty} testId={testId} />;
  const open = (event: ProductionEventView) => {
    seed(event);
    navigate(`/events/${event.id}`, { state: { listSearch } });
  };
  return (
    <div data-testid={testId}>
      <DataTable
        caption={caption}
        columns={columns}
        rows={paged.rows}
        getRowKey={(event) => event.id}
        pager={paged.pager}
        status={paged.status}
        empty={shownEmpty}
        onRowClick={open}
        rowsHaveLink
      />
    </div>
  );
}
