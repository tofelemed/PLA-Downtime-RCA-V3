import { useMemo, useState } from 'react';
import { listDateTime } from '@/features/event-hub/model/list-date';
import { formatDate, formatTime, useCalendarPreference, type DateDisplayOptions } from '@/lib/dates';

/** An operation without an end yet (never an end time or 0). */
export const STILL_RUNNING = 'Still running';

export interface OperationTimes {
  /** "17 Oct 08:10" on the plant clock, with the year only outside the current plant year (page 26 ruling 10) */
  at: (iso: string | null | undefined) => string;
  /** "17 Oct 08:10 – 08:40", the end's day only when it differs; "17 Oct 08:10 – Still running" while open (ruling 13) */
  span: (start: string, end: string | null) => string;
}

/** The operation's times in the short plant form; `nowIso` fixes the current plant year. */
export function operationTimes(opts: DateDisplayOptions, nowIso: string): OperationTimes {
  const at = listDateTime({}, opts, nowIso);
  const span = (start: string, end: string | null) => {
    if (!end) return `${at(start)} – ${STILL_RUNNING}`;
    const sameDay = formatDate(start, opts) === formatDate(end, opts);
    return `${at(start)} – ${sameDay ? formatTime(end, opts) : at(end)}`;
  };
  return { at, span };
}

/** The operation times in the plant zone and calendar; "now" is read once per mount, as the event lists do. */
export function useOperationTimes(timeZone: string): OperationTimes {
  const preference = useCalendarPreference();
  const [now] = useState(() => new Date().toISOString());
  return useMemo(() => operationTimes({ timeZone, ...preference }, now), [timeZone, preference, now]);
}
