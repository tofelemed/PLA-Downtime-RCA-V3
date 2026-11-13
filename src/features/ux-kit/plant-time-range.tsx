import { useState } from 'react';
import { withYearOutside } from '@/features/event-hub/model/list-date';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { formatPlantTime } from './format/plant-time';
import { splitZone } from './plant-time';

export interface PlantTimeRangeProps {
  from: string | null | undefined;
  /** null / undefined: the range is open (`openLabel`) */
  to: string | null | undefined;
  tz: string;
  openLabel?: string;
  /** false: no zone line under the range (the app header shows the plant zone) */
  withZone?: boolean;
  /**
   * opt-in (page 33 ruling 7): the owner's short form "17 Oct 06:00 – 18 Oct 06:00" on the plant clock and calendar,
   * the year only outside the current plant year, both full instants in the `title`; `withZone` does not apply
   */
  short?: boolean;
  className?: string;
}

/** The short form of the range, its full instants (date, time and zone) on hover. */
function ShortRange({ from, to, tz, openLabel = 'open-ended', className }: PlantTimeRangeProps) {
  const preference = useCalendarPreference();
  const [now] = useState(() => new Date().toISOString());
  const opts = { timeZone: tz, ...preference };
  const outside = withYearOutside(opts, now);
  const withYear = outside(from) || Boolean(to && outside(to));
  const full = [from, to].filter(Boolean).map((iso) => formatPlantTime(iso, tz, true, preference));
  return (
    <span className={className} title={full.join(' – ')}>
      <time dateTime={from ?? undefined}>{formatShortDateTime(from, opts, withYear)}</time>
      {' – '}
      {to ? <time dateTime={to}>{formatShortDateTime(to, opts, withYear)}</time> : openLabel}
    </span>
  );
}

/** `2026-10-17 06:00 → 2026-10-18 06:00` with the plant zone once on a small line under it. */
function EntryRange({ from, to, tz, openLabel = 'open-ended', withZone = true, className }: PlantTimeRangeProps) {
  const preference = useCalendarPreference();
  const start = splitZone(formatPlantTime(from, tz, true, preference));
  const end = to ? splitZone(formatPlantTime(to, tz, true, preference)) : null;
  const zone = start.zone ?? end?.zone ?? null;
  return (
    <span className={className}>
      <span className="whitespace-nowrap">
        <time dateTime={from ?? undefined} title={from ?? undefined}>{start.clock}</time>
        {' → '}
        {end ? <time dateTime={to ?? undefined} title={to ?? undefined}>{end.clock}</time> : openLabel}
      </span>
      {withZone && zone && <span className="block whitespace-nowrap text-xs text-muted-foreground"> {zone}</span>}
    </span>
  );
}

/**
 * A validity range for table cells: the entry form with the plant zone once under it (the same facts as two
 * `PlantTime`s at about half the width), or with `short` the owner's short form.
 */
export function PlantTimeRange(props: PlantTimeRangeProps) {
  return props.short ? <ShortRange {...props} /> : <EntryRange {...props} />;
}
