import { useMemo } from 'react';
import { DateRangeInput, rangeFromDates, datesFromRange, type DateRangeInputProps, type InstantRange } from '@/features/ux-kit/date-inputs';
import { usePickedPlantDays } from '@/features/ux-kit/use-picked-plant-days';
import { plantDaysOf } from '../model/window-range';

/** Presentation options passed through to the date range fields (labels, calendar button). */
type FieldOptions = Pick<DateRangeInputProps, 'toLabel' | 'calendarPicker' | 'weekStart' | 'hideLegend' | 'toolbar' | 'hideFieldLabels'>;

export interface PlantDaysInputProps extends FieldOptions {
  label: string;
  value: { from: string; to: string };
  timeZone: string;
  /** `HH:mm`: the server plant clock's day start (`clock.dayStart`), to name the days of `value`; null = not configured */
  dayStart: string | null;
  /** receives the server window of the chosen production days (`GET /v2/plant-clock` range start / end) */
  onChange: (range: { from: string; to: string }) => void;
}

/**
 * Inclusive production days typed in the plant date format (QA PLA M1, Reports N1; owner decision 2026-10-19
 * "Production-day boundaries"): the fields show the window's days (the production days it touches when it is not whole
 * days), and choosing 17 → 17 sends the server's window of that production day (Task 1.8b) — never midnight, never a
 * boundary computed in the browser; nothing is sent while the server answers.
 */
export function PlantDaysInput({ label, value, timeZone, dayStart, onChange, ...options }: PlantDaysInputProps) {
  const { start, end } = plantDaysOf(value, timeZone, dayStart);
  // stable while the shown days hold: the fields keep a half-typed pick while the server answers
  const shown = useMemo(() => rangeFromDates({ start, end }, timeZone), [start, end, timeZone]);
  const pick = usePickedPlantDays(onChange);
  const choose = (range: InstantRange) => pick(datesFromRange(range, timeZone));
  return <DateRangeInput label={label} value={shown} timeZone={timeZone} onChange={choose} textEntry {...options} />;
}
