import { useRef, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/features/ux-kit/controls/button';
import { DatePickerField, type LocalDateRange } from '@/features/ux-kit/date-inputs';
import { InlineError } from '@/features/ux-kit/errors';
import { customRangeText, type CustomWindow } from '@/features/ux-kit/global-window';
import { usePickedPlantDays } from '@/features/ux-kit/use-picked-plant-days';
import { useCalendarPreference } from '@/lib/dates';
import { ActionIcon, UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

export interface HeaderCustomRangeProps {
  /** the picked range in force, or null while the preset applies */
  custom: CustomWindow | null;
  onApply: (custom: CustomWindow) => void;
  /** back to the preset */
  onClear: () => void;
}

/** Keeps a range in order: a From after To, or a To before From, makes the range that one day. */
function ordered(days: LocalDateRange, part: 'start' | 'end', isoDate: string): LocalDateRange {
  const next = { ...days, [part]: isoDate };
  return next.start && next.end && next.start > next.end ? { start: isoDate, end: isoDate } : next;
}

/**
 * From and To picked from the calendar, then Apply: the server cuts the picked production days (Task 1.8b), and only
 * its answer is applied, never a browser-computed boundary. A refused pick says why and the window stays as it was.
 */
function CustomRangeForm({ custom, onApplied }: { custom: CustomWindow | null; onApplied: (custom: CustomWindow) => void }) {
  const [days, setDays] = useState<LocalDateRange>({ start: custom?.start ?? '', end: custom?.end ?? '' });
  const asked = useRef<LocalDateRange | null>(null);
  const { pick, refused } = usePickedPlantDays((window) => {
    const picked = asked.current;
    if (picked) onApplied({ ...window, start: picked.start, end: picked.end });
  });
  const set = (part: 'start' | 'end') => (isoDate: string) => setDays((current) => ordered(current, part, isoDate));
  const apply = () => {
    asked.current = days;
    pick(days);
  };
  return (
    <div className="flex flex-col gap-3" role="group" aria-label="Custom range">
      <div className="flex items-center gap-2">
        <DatePickerField label="From" value={days.start} onChange={set('start')} fallbackDate={days.end || undefined} testId="header-custom-from" />
        <span aria-hidden className="text-muted-foreground">
          –
        </span>
        <DatePickerField label="To" value={days.end} onChange={set('end')} fallbackDate={days.start || undefined} testId="header-custom-to" />
      </div>
      {refused ? <InlineError error={refused} /> : null}
      <div className="flex justify-end">
        <Button size="sm" disabled={!days.start || !days.end} onClick={apply} data-testid="header-custom-apply">
          Apply
        </Button>
      </div>
    </div>
  );
}

/**
 * The header's "Custom range" (owner 13 Dec 2026, round 3): a button that opens From / To calendars; once applied it
 * reads the picked days ("12 – 20 Nov 2026", plant calendar and digits) with × to go back to the preset.
 */
export function HeaderCustomRange({ custom, onApply, onClear }: HeaderCustomRangeProps) {
  const pref = useCalendarPreference();
  const [open, setOpen] = useState(false);
  const label = custom ? customRangeText(custom, pref) : 'Custom range';
  return (
    <div className="flex items-center">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="secondary" className={cn('tabular-nums', custom && 'rounded-e-none')} aria-label={custom ? `Custom range: ${label}. Change it` : 'Custom range'} data-testid="header-custom-range">
            <UiIcon.datePicker aria-hidden />
            <span dir="ltr">{label}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto p-3" onOpenAutoFocus={(event) => event.preventDefault()}>
          <CustomRangeForm
            custom={custom}
            onApplied={(next) => {
              setOpen(false);
              onApply(next);
            }}
          />
        </PopoverContent>
      </Popover>
      {custom && (
        <Button variant="secondary" size="icon" className="rounded-s-none border-s-0" aria-label="Clear custom range: use the preset" onClick={onClear} data-testid="header-custom-clear">
          <ActionIcon.close aria-hidden />
        </Button>
      )}
    </div>
  );
}
