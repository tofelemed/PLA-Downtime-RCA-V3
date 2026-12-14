import type { ShiftInstanceView } from '@/api/v2/types/units';
import { useSelectClass } from '@/features/pla-analytics/components/filter-classes';
import { shiftLabel as shiftWord } from '@/features/plan-dashboard/model/period-title';
import { formatShortDate, formatTime, useCalendarPreference } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { useShiftWindows } from '../hooks/use-shift-windows';
import { usePlantFormat } from '../hooks/use-plant-format';

/** A window the page chose for itself: its bounds and the words it reads by. */
export interface PickedWindow {
  from: string;
  to: string;
  label: string;
}

export interface ShiftSelectProps {
  /** the one chosen unit (shift instances are per unit) */
  unitId: string;
  /** the list's bounds now: a shift is shown as chosen when they are exactly its own */
  from: string | null;
  to: string | null;
  onChoose: (window: PickedWindow) => void;
}

/**
 * The Event Hub's page-only shift window (owner P01 D2: Event Hub keeps its shift presets beside the header window): the
 * current or a recent shift of the one chosen unit, "12 Nov · Day · 06:00" (page 29 ruling 20). Choosing one overrides
 * the header's window on this page; nothing is offered while the unit has no started shift.
 */
export function ShiftSelect({ unitId, from, to, onChoose }: ShiftSelectProps) {
  const selectClass = useSelectClass();
  const { timezone } = usePlantFormat();
  const preference = useCalendarPreference();
  const { instances, current } = useShiftWindows(unitId);
  if (instances.length === 0) return null;
  const nameOf = (shift: ShiftInstanceView) =>
    shift === current ? `Current shift (${shift.shiftName})` : `${formatShortDate(shift.localDate, preference, false)} · ${shiftWord(shift.shiftName)}`;
  const optionText = (shift: ShiftInstanceView) => (shift === current ? nameOf(shift) : `${nameOf(shift)} · ${formatTime(shift.utcStart, { timeZone: timezone, ...preference })}`);
  const chosen = instances.find((shift) => shift.utcStart === from && shift.utcEnd === to);
  const choose = (utcStart: string) => {
    const shift = instances.find((entry) => entry.utcStart === utcStart);
    if (shift) onChoose({ from: shift.utcStart, to: shift.utcEnd, label: nameOf(shift) });
  };
  return (
    <select aria-label="Shift" data-testid="event-shift" className={cn(selectClass, 'w-auto')} value={chosen?.utcStart ?? ''} onChange={(event) => choose(event.target.value)}>
      <option value="" disabled>
        Shift
      </option>
      {instances.map((shift) => (
        <option key={shift.utcStart} value={shift.utcStart}>
          {optionText(shift)}
        </option>
      ))}
    </select>
  );
}
