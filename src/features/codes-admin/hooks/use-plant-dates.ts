import { useMemo } from 'react';
import { formatDateTime, formatRange, formatShortDate, formatShortDateTime, useCalendarPreference, utcToPlantLocal } from '@/lib/dates';
import { withYearOutside } from '@/features/event-hub/model/list-date';
import { BUILT_IN_DEFAULT_START, isBuiltInDefaultStart } from '@/features/ux-kit/format/built-in-default';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';

/** The seeded first version's start in the short form (page 50 ruling 22). */
export const BUILT_IN_DEFAULT_SHORT = 'Built-in default';

type DateText = (iso: string | null | undefined) => string;

export interface PlantDates {
  timezone: string;
  /** true when no plant timezone is configured and UTC is used */
  utcFallback: boolean;
  /** `2026-10-12 06:30` on the plant clock, in the tenant calendar */
  dateTime: DateText;
  /** `2026-10-12 06:00 – ongoing` for a half-open validity; a seeded default reads "Built-in default (from the start)" */
  validity: (from: string | null | undefined, to: string | null | undefined) => string;
  /** the start of a version, or "Built-in default (from the start)" for the epoch sentinel */
  effectiveFrom: DateText;
  /** opt-in short form (page 50 ruling 22): `12 Oct 06:30`, the year only outside the current plant year */
  shortDateTime: DateText;
  /** the plant day of an instant in the short form: `17 Oct`, the year only outside the current plant year */
  shortDate: DateText;
  /** a validity in the short form: "Since 12 Oct 06:00", "12 Oct 06:00 – 2 Nov 09:15", "Built-in default" */
  shortValidity: (from: string | null | undefined, to: string | null | undefined) => string;
}

interface ShortForms {
  shortDateTime: DateText;
  shortDate: DateText;
  shortValidity: PlantDates['shortValidity'];
}

function shortFormsOf(opts: { timeZone: string } & ReturnType<typeof useCalendarPreference>, nowIso: string): ShortForms {
  const outside = withYearOutside(opts, nowIso);
  const shortDateTime: DateText = (iso) => formatShortDateTime(iso, opts, outside(iso));
  const shortDate: DateText = (iso) => (iso ? formatShortDate(utcToPlantLocal(iso, opts.timeZone).slice(0, 10), opts, outside(iso)) : formatShortDate(iso, opts));
  const shortValidity = (from: string | null | undefined, to: string | null | undefined) => {
    const start = isBuiltInDefaultStart(from) ? BUILT_IN_DEFAULT_SHORT : shortDateTime(from);
    if (to) return `${start} – ${shortDateTime(to)}`;
    return isBuiltInDefaultStart(from) ? start : `Since ${start}`;
  };
  return { shortDateTime, shortDate, shortValidity };
}

/**
 * Date display of the codes & rules and finance screens: plant zone (said once in the page header,
 * not per cell), tenant calendar (Gregorian / Persian) and digits.
 */
export function usePlantDates(): PlantDates {
  const { timezone, source } = usePlantTimezone();
  const preference = useCalendarPreference();
  return useMemo(() => {
    const opts = { timeZone: timezone, ...preference };
    const dateTime = (iso: string | null | undefined) => formatDateTime(iso, opts);
    const validity = (from: string | null | undefined, to: string | null | undefined) => {
      if (!isBuiltInDefaultStart(from)) return formatRange(from, to, opts);
      return to ? `${BUILT_IN_DEFAULT_START} – ${dateTime(to)}` : BUILT_IN_DEFAULT_START;
    };
    return {
      timezone,
      utcFallback: source === 'utc-fallback',
      dateTime,
      validity,
      effectiveFrom: (iso) => (isBuiltInDefaultStart(iso) ? BUILT_IN_DEFAULT_START : dateTime(iso)),
      ...shortFormsOf(opts, new Date().toISOString()),
    };
  }, [timezone, source, preference]);
}
