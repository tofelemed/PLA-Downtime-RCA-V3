import type { BadActorGroupBy } from '@/api/v2/types/bad-actors';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { parsePlantMonth, shiftPlantMonth, useCalendarPreference } from '@/lib/dates';
import { GROUP_LABELS, LIMITS, limitLabel, monthText, type BadActorFilters } from './bad-actor-model';

const GROUPS = Object.keys(GROUP_LABELS) as BadActorGroupBy[];
const LIMIT_OPTIONS = LIMITS.map(String);
/** months offered back from the plant's current month */
const SPAN = 24;

/** The months offered: 24 back from the plant's current month, and the chosen month when it is outside them. */
function monthsOf(latest: string, value: string): string[] {
  const months = Array.from({ length: SPAN }, (_, i) => shiftPlantMonth(latest, i));
  if (!months.includes(value) && parsePlantMonth(value)) months.unshift(value);
  return months;
}

export interface BadActorFiltersProps {
  filters: BadActorFilters;
  /** the server's current plant month, the latest one offered */
  latestMonth: string;
  onChange: (patch: Partial<BadActorFilters>) => void;
}

/**
 * The page's three choices, top right in the header (owner 14 Dec 2026, as Month close): the review month in the plant
 * calendar (Gregorian or Jalali, plant digits; one dropdown, no steppers), the grouping and the top, each named by its
 * options, the labels for screen readers only. The review is monthly by design, so it has no window of its own.
 */
export function BadActorFilterFields({ filters, latestMonth, onChange }: BadActorFiltersProps) {
  const preference = useCalendarPreference();
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bad actor choices" data-testid="bad-actor-filters">
      <BandSelect id="bad-actor-month" label="Review month" value={filters.month} options={monthsOf(latestMonth, filters.month)} labelOf={(month) => monthText(month, preference)} onChange={(month) => onChange({ month })} widthClass="w-auto" />
      <BandSelect id="bad-actor-group" label="Group by" value={filters.groupBy} options={GROUPS} labelOf={(group) => GROUP_LABELS[group]} onChange={(groupBy) => onChange({ groupBy })} widthClass="w-auto" />
      <BandSelect id="bad-actor-limit" label="Top" value={String(filters.limit)} options={LIMIT_OPTIONS} labelOf={(limit) => limitLabel(Number(limit))} onChange={(limit) => onChange({ limit: Number(limit) })} widthClass="w-auto" />
    </div>
  );
}
