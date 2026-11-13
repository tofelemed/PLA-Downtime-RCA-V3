import { useCallback, useMemo, useState } from 'react';
import { formatDate, formatDateTime, formatOperationalDate, formatShortDate, formatShortDateTime, formatTime, useCalendarPreference } from '@/lib/dates';
import { withYearOutside } from '@/features/event-hub/model/list-date';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { plantDayOf } from './model/plant-day';

/** The short plant form of the RCA lists (page 18 ruling 13): "30 Nov", "17 Oct 08:00", the year only outside this plant year. */
function useShortForms(timezone: string) {
  const preference = useCalendarPreference();
  const [now] = useState(() => new Date().toISOString());
  const outside = useMemo(() => withYearOutside({ timeZone: timezone, ...preference }, now), [timezone, preference, now]);
  /** a stored calendar day as is, or an instant as its plant day */
  const shortDay = useCallback(
    (value: string | null | undefined) => {
      const day = plantDayOf(value, timezone);
      return formatShortDate(day || null, preference, outside(day));
    },
    [timezone, preference, outside],
  );
  const shortDateTime = useCallback(
    (iso: string | null | undefined) => formatShortDateTime(iso, { timeZone: timezone, ...preference }, outside(iso)),
    [timezone, preference, outside],
  );
  /** "17 Oct 08:00–09:00", the end's time only on the same plant day; else "17 Oct 23:00 – 18 Oct 01:00" (page 19 Ask 5) */
  const shortSpan = useCallback(
    (start: string, end: string) => {
      if (plantDayOf(start, timezone) !== plantDayOf(end, timezone)) return `${shortDateTime(start)} – ${shortDateTime(end)}`;
      return `${shortDateTime(start)}–${formatTime(end, { timeZone: timezone, ...preference })}`;
    },
    [timezone, preference, shortDateTime],
  );
  return { shortDay, shortDateTime, shortSpan };
}

/** Plant-zone, tenant-calendar text for RCA screens (dates, date-times and calendar days, and their short forms). */
export function useRcaFormat() {
  const { timezone } = usePlantTimezone();
  const preference = useCalendarPreference();
  const dateTime = useCallback((iso: string | null | undefined) => formatDateTime(iso, { timeZone: timezone, ...preference }), [timezone, preference]);
  const date = useCallback((iso: string | null | undefined) => formatDate(iso, { timeZone: timezone, ...preference }), [timezone, preference]);
  /** a stored calendar day (`2026-10-12`) as is, or an instant as the plant's day (never the UTC day) */
  const day = useCallback(
    (value: string | null | undefined) => formatOperationalDate(plantDayOf(value, timezone) || null, preference),
    [timezone, preference],
  );
  const { shortDay, shortDateTime, shortSpan } = useShortForms(timezone);
  return useMemo(() => ({ timezone, dateTime, date, day, shortDay, shortDateTime, shortSpan }), [timezone, dateTime, date, day, shortDay, shortDateTime, shortSpan]);
}
