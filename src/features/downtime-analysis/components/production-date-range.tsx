import { useMemo } from 'react';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import { DateRangeInput, datesFromRange } from '@/features/ux-kit/date-inputs';
import { InlineError } from '@/features/ux-kit/errors';
import { isPlantNotConfigured } from '@/features/ux-kit/plant-clock-refusal';
import { usePickedPlantDays } from '@/features/ux-kit/use-picked-plant-days';
import { toCalendarDayRange } from '../model/production-day-range';

export interface ProductionDateRangeProps {
  from: string;
  to: string;
  timeZone: string;
  onChange: (range: { from: string; to: string }) => void;
}

/**
 * "Period dates" of the downtime window in production days (owner decision 2026-10-19, QA L20): one day picked
 * sends the server's window of that production day (06:00–06:00 plant time, `GET /v2/plant-clock`, Task 1.8b), and
 * that window reads From 17 Oct, To 17 Oct. Fields as on the PLA band: typed in the plant date format with the
 * plant-calendar picker, h-9 toolbar items sized to a date, their labels for screen readers only (page 13 ruling 5).
 * Hidden while the plant clock loads; a plant without a day start says so instead of guessing one. A refused pick
 * says why in words and the applied window stays (1.9 review fix 15).
 */
export function ProductionDateRange({ from, to, timeZone, onChange }: ProductionDateRangeProps) {
  const { clock, loading, error, refetch } = usePlantClock();
  const { pick, refused } = usePickedPlantDays(onChange);
  const dayStart = clock?.dayStart ?? null;
  // stable while the window holds: the fields keep a half-typed pick while the server answers
  const shown = useMemo(() => (dayStart ? toCalendarDayRange({ from, to }, timeZone, dayStart) : null), [from, to, timeZone, dayStart]);
  if (loading) return null;
  // a failed clock is an error with Retry, never "not configured" (only a 422 "not set up" refusal is)
  if (error && !isPlantNotConfigured(error)) return <InlineError error={error} onRetry={refetch} className="self-center" />;
  if (!shown) {
    return (
      <p className="self-center text-sm text-muted-foreground" data-testid="downtime-dates-not-configured">
        Production day start not configured
      </p>
    );
  }
  // `contents` keeps From / To items of the band's window group; the toolbar fields size themselves to a date (UI review X1)
  return (
    <div className="contents" data-testid="downtime-dates">
      <DateRangeInput
        label="Period dates"
        toLabel="To"
        calendarPicker
        textEntry
        toolbar
        hideFieldLabels
        value={shown}
        timeZone={timeZone}
        onChange={(range) => pick(datesFromRange(range, timeZone))}
      />
      {refused ? <InlineError error={refused} className="self-center" /> : null}
    </div>
  );
}
