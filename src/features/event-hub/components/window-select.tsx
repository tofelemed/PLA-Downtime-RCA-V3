import { useId } from 'react';
import { useSelectClass } from '@/features/pla-analytics/components/filter-classes';
import { shiftLabel as shiftWord } from '@/features/plan-dashboard/model/period-title';
import type { ShiftInstanceView } from '@/api/v2/types/units';
import { formatShortDate, formatTime, useCalendarPreference } from '@/lib/dates';
import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';
import { cn } from '@/lib/utils';
import { offeredPresets, presetWindow } from '../model/event-filters';
import { windowHint } from '../model/event-hub-help';
import type { RelativeWindowKey } from '../model/relative-window';
import { usePlantFormat } from '../hooks/use-plant-format';
import { useShiftWindows } from '../hooks/use-shift-windows';
import type { InstantBounds } from '../model/custom-range';
import { CustomRangePopover } from './custom-range-popover';

export interface ChosenWindow {
  from: string;
  to: string;
  label: string;
  /** a rolling preset (kept relative in the URL); absent for a shift or a custom range */
  relative?: RelativeWindowKey | null;
}

export interface WindowSelectProps {
  /** the units of the filter; the shift list needs exactly one (shift instances are per unit) */
  unitIds: readonly string[];
  label: string;
  /** current bounds of the list (the custom range starts from them) */
  bounds: InstantBounds;
  onChange: (window: ChosenWindow) => void;
}

const CURRENT_SHIFT = 'current-shift';

/**
 * Window of the list (UX04 "choose unit and shift", E-2): a rolling preset (resolved from now on every
 * fetch, A-5), the current or a recent shift of the one chosen unit, or a custom range on the plant clock.
 * Two items of the band (the select named by its option, then "Custom range…"); why no shift or no short window is
 * offered is the select's description, read on hover, focus and by screen readers (page 29 ruling 4). Shifts read
 * "12 Nov · Shift A · 06:00" (ruling 20). Instants are taken when the user picks, never during render.
 */
export function WindowSelect({ unitIds, label, bounds, onChange }: WindowSelectProps) {
  const selectClass = useSelectClass();
  const { timezone } = usePlantFormat();
  const preference = useCalendarPreference();
  const hintId = useId();
  const unitId = unitIds.length === 1 ? unitIds[0] : null;
  const { instances, current } = useShiftWindows(unitId);
  const { isDay } = useLossAccountingMode(unitId ?? undefined);
  const presets = offeredPresets(isDay);
  const shiftLabel = (shift: ShiftInstanceView) => `${formatShortDate(shift.localDate, preference, false)} · ${shiftWord(shift.shiftName)}`;
  const shiftTime = (shift: ShiftInstanceView) => formatTime(shift.utcStart, { timeZone: timezone, ...preference });
  const hint = windowHint(unitIds.length, isDay);
  // QA L1: the current preset is the selected option, never repeated as a placeholder
  const shownPreset = presets.find((entry) => entry.label === label);
  const selected = shownPreset ? `preset:${shownPreset.key}` : '';

  const choose = (value: string) => {
    const preset = presets.find((entry) => `preset:${entry.key}` === value);
    if (preset) return onChange({ ...presetWindow(preset.hours, preset.label, Date.now()), relative: preset.key });
    const shift = value === CURRENT_SHIFT ? current : instances.find((entry) => `shift:${entry.utcStart}` === value);
    if (shift) onChange({ from: shift.utcStart, to: shift.utcEnd, label: value === CURRENT_SHIFT ? `Current shift (${shift.shiftName})` : shiftLabel(shift) });
  };

  return (
    <>
      <select
        id="event-window"
        data-testid="event-window"
        aria-label="Window"
        aria-describedby={hint ? hintId : undefined}
        title={hint ?? undefined}
        className={cn(selectClass, 'w-44')}
        value={selected}
        onChange={(event) => choose(event.target.value)}
      >
        {!shownPreset && (
          <option value="" disabled>
            {label}
          </option>
        )}
        {presets.map((preset) => (
          <option key={preset.key} value={`preset:${preset.key}`}>
            {preset.label}
          </option>
        ))}
        {current && <option value={CURRENT_SHIFT}>{`Current shift (${current.shiftName})`}</option>}
        {instances.length > 0 && (
          <optgroup label="Shifts">
            {instances.map((shift) => (
              <option key={shift.utcStart} value={`shift:${shift.utcStart}`}>
                {`${shiftLabel(shift)} · ${shiftTime(shift)}`}
              </option>
            ))}
          </optgroup>
        )}
      </select>
      {hint && (
        <span id={hintId} className="sr-only">
          {hint}
        </span>
      )}
      <CustomRangePopover value={bounds} timeZone={timezone} onApply={(range) => onChange({ ...range, label: 'Custom range' })} />
    </>
  );
}
