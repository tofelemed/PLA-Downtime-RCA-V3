import { useCallback, useMemo, useState } from 'react';
import { formatShortDate, formatShortDateTime, formatTime, useCalendarPreference } from '@/lib/dates';
import { withYearOutside } from '@/features/event-hub/model/list-date';
import { plantDayOf } from '@/features/rca/model/plant-day';

/** A short date, or date and time, never splits at a line end (UI review 58.5, 59.3): its spaces are no-break spaces. */
const keepWhole = (text: string) => text.replace(/ /g, '\u00a0');

/**
 * The short plant form shared by the RCA screens and the event page (page 18 ruling 13, page 30 ruling 9): "30 Nov",
 * "17 Oct 08:00", "17 Oct 08:00–09:00", the year only outside this plant year. Each date stays whole on one line; a
 * span across days may break only around its dash.
 */
export function useShortForms(timezone: string) {
  const preference = useCalendarPreference();
  const [now] = useState(() => new Date().toISOString());
  const outside = useMemo(() => withYearOutside({ timeZone: timezone, ...preference }, now), [timezone, preference, now]);
  /** a stored calendar day as is, or an instant as its plant day */
  const shortDay = useCallback(
    (value: string | null | undefined) => {
      const day = plantDayOf(value, timezone);
      return keepWhole(formatShortDate(day || null, preference, outside(day)));
    },
    [timezone, preference, outside],
  );
  const shortDateTime = useCallback(
    (iso: string | null | undefined) => keepWhole(formatShortDateTime(iso, { timeZone: timezone, ...preference }, outside(iso))),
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
