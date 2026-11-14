import { useMemo, useState } from 'react';
import { usePlantDates } from '@/features/codes-admin/hooks/use-plant-dates';
import { withYearOutside } from '@/features/event-hub/model/list-date';
import { isBuiltInDefaultStart } from '@/features/ux-kit/format/built-in-default';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';

const OPEN_ENDED = 'open-ended';
const FROM_THE_START = 'From the start';

type Validity = (from: string | null | undefined, to: string | null | undefined) => string;

export interface FinanceDates {
  /** list form (page 55 rulings 4, 17): "17 Oct 06:00 – open-ended", the year only outside the plant year; the seeded start "From the start" */
  listValidity: Validity;
  /** the full instants of a validity, for a list cell's `title` */
  fullValidity: Validity;
  /** an approved financial record keeps the year: "1 Oct 2026 00:00 – open-ended" */
  recordValidity: Validity;
  /** "18 Oct 2026 15:59" */
  recordDateTime: (iso: string | null | undefined) => string;
}

/** The Valuation pages' dates on the plant clock and calendar (page 55 ruling 17); nothing is computed beyond the form. */
export function useFinanceDates(): FinanceDates {
  const dates = usePlantDates();
  const preference = useCalendarPreference();
  const [now] = useState(() => new Date().toISOString());
  return useMemo(() => {
    const opts = { timeZone: dates.timezone, ...preference };
    const outside = withYearOutside(opts, now);
    const withYear = (from: string | null | undefined, to: string | null | undefined) => outside(from) || Boolean(to && outside(to));
    const range = (from: string | null | undefined, to: string | null | undefined, year: boolean) => {
      const start = isBuiltInDefaultStart(from) ? FROM_THE_START : formatShortDateTime(from, opts, year);
      return `${start} – ${to ? formatShortDateTime(to, opts, year) : OPEN_ENDED}`;
    };
    return {
      listValidity: (from, to) => range(from, to, !isBuiltInDefaultStart(from) && withYear(from, to)),
      fullValidity: dates.validity,
      recordValidity: (from, to) => range(from, to, true),
      recordDateTime: (iso) => formatShortDateTime(iso, opts, true),
    };
  }, [dates, preference, now]);
}
