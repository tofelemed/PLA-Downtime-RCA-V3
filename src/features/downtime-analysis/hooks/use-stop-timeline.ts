import { useCallback, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePlantDayRange } from '@/api/v2/queries/plant-clock';
import { usePlantClockDay } from '@/features/ux-kit/use-plant-clock-day';
import { useProductionEvents } from '@/api/v2/queries/production-events';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { ProductionEventView } from '@/api/v2/types/events';
import type { PlantDay, PlantDayRange } from '@/api/v2/types/plant-clock';
import { usePlantFormat } from '@/features/event-hub/hooks/use-plant-format';
import { listDateTime } from '@/features/event-hub/model/list-date';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useCalendarPreference } from '@/lib/dates';
import type { DowntimeFilters } from '../model/downtime-filters';
import { boundaryLeft, oldestStart, segmentText, timelineRows } from '../model/timeline';
import { productionDatesOf } from '@/features/pla-analytics/model/window-range';
import { axisTicks } from '../model/timeline-axis';

/** 500 stops a load; "Load more stops" asks for the next 500 (ruling 26). */
const PAGE = 500;
const NO_DAYS: readonly PlantDay[] = [];

/** The timeline's request: the units and window, every class (ruling 22), newest first. Unchanged by page 14. */
function useTimelineQuery(filters: DowntimeFilters, timeZone: string) {
  return useProductionEvents(
    {
      limit: PAGE,
      sort: '-startTime',
      from: filters.from,
      to: filters.to,
      physicalTypes: ['downtime'],
      physicalStates: ['closed', 'open'],
      ...(filters.unitIds.length > 0 ? { unitIds: [...filters.unitIds].sort() } : {}),
    },
    timeZone,
  );
}

/** The plant's words for a bar: the short start (year when the window is not of this year) and the duration. */
function useBarWords(filters: DowntimeFilters) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const { duration } = usePlantFormat();
  const [now] = useState(() => new Date().toISOString());
  const dateTime = useMemo(() => listDateTime(filters, { timeZone: env.timezone, ...pref }, now), [filters, env.timezone, pref, now]);
  const describe = useCallback(
    (event: ProductionEventView) => segmentText(event, { unitName: env.unitName, dateTime, duration, reasonName: env.reasonName }),
    [env.unitName, env.reasonName, dateTime, duration],
  );
  return { dateTime, describe };
}

/** The days of the asked window only: the previous window's days are kept while the new ones load (1.9 review fix 16). */
function askedDays(range: PlantDayRange | null, start: string | null, end: string | null): readonly PlantDay[] {
  return range !== null && range.fromDate === start && range.toDate === end ? range.days : NO_DAYS;
}

/** The server's production days the window touches (`GET /v2/plant-clock` range), for the axis; none while they load. */
function useWindowDays(filters: DowntimeFilters, timeZone: string) {
  const dayStart = usePlantClockDay().dayStart;
  const dates = dayStart === null ? null : productionDatesOf(filters, timeZone, dayStart);
  const start = dates?.start || null;
  const end = dates?.end || null;
  const { range } = usePlantDayRange(start, end);
  return { dayStart, days: askedDays(range, start, end) };
}

/**
 * Everything the stop timeline draws (layout read off the loaded stops, no figure): the lanes in unit-name order, the
 * axis ticks on the plant's production days, the oldest loaded start and where it sits while older stops are not loaded.
 */
export function useStopTimeline(filters: DowntimeFilters) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const { dayStart, days } = useWindowDays(filters, env.timezone);
  const navigate = useNavigate();
  const location = useLocation();
  const query = useTimelineQuery(filters, env.timezone);
  const words = useBarWords(filters);
  const events = useMemo(() => flattenPages(query.data?.pages), [query.data]);
  const rows = useMemo(() => timelineRows(events, filters, env.unitName), [events, filters, env.unitName]);
  const ticks = useMemo(() => axisTicks(filters, { timeZone: env.timezone, pref }, days), [filters, env.timezone, pref, days]);
  const oldest = query.hasNextPage ? oldestStart(events) : null;
  const left = boundaryLeft(oldest, filters);
  const onOpen = useCallback((event: ProductionEventView) => navigate(`/events/${event.id}`, { state: { listSearch: `${location.pathname}${location.search}` } }), [navigate, location]);
  const since = oldest ? words.dateTime(oldest) : null;
  const boundary = left !== null && since ? { left, title: `Stops before ${since} are not drawn yet`, undrawn: `Not drawn yet: stops before ${since} are not loaded` } : null;
  const scale = { describe: words.describe, grid: ticks.map((tick) => tick.left), boundary, onOpen };
  return { query, events, rows, ticks, since, dayStart, scale, unitName: env.unitName };
}
