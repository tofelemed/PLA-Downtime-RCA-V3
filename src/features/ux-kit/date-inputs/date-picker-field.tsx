import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { WeekStart } from '@/api/v2/types/administration';
import { useCalendarPreference } from '@/lib/dates';
import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { ControlPlaceProvider, useFieldSizeClass } from '../controls/control-place';
import { CalendarPanelFor } from './calendar-popover';
import { dateToText } from './date-input-model';

export interface DatePickerFieldProps {
  /** the field's name for screen readers ("From", "To") */
  label: string;
  /** `YYYY-MM-DD` or `''` */
  value: string;
  onChange: (isoDate: string) => void;
  /** the date the calendar opens on when `value` is empty (default: today on the plant clock) */
  fallbackDate?: string;
  weekStart?: WeekStart;
  disabled?: boolean;
  testId?: string;
}

const FIELD_CLASS =
  'inline-flex w-[8.5rem] items-center justify-between gap-2 rounded-md border border-input bg-background px-2.5 text-start tabular-nums ring-offset-background max-md:text-base ' +
  'hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

/**
 * A date chosen from a calendar only (owner 13 Dec 2026, global rule for date fields): the field shows the date in the
 * plant calendar and digits with the calendar icon inside it; clicking anywhere on it opens the month grid. No typing.
 * Its height and text follow its place (owner 14 Dec 2026): 32 px in a page header, 28 px in a card head.
 */
export function DatePickerField({ label, value, onChange, fallbackDate, weekStart, disabled, testId }: DatePickerFieldProps) {
  const preference = useCalendarPreference();
  const [open, setOpen] = useState(false);
  const sizeClass = useFieldSizeClass();
  const text = dateToText(value, preference.calendar, preference.digits);
  const choose = (isoDate: string) => {
    setOpen(false);
    onChange(isoDate);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={cn(FIELD_CLASS, sizeClass, !text && 'text-muted-foreground')} aria-label={`${label}: ${text || 'not chosen'}. Open calendar`} disabled={disabled} data-testid={testId}>
          <span dir="ltr">{text || label}</span>
          <UiIcon.datePicker className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-3" onOpenAutoFocus={(event) => event.preventDefault()}>
        <ControlPlaceProvider place={null}>
          <CalendarPanelFor
            opening={value || fallbackDate}
            weekStart={weekStart}
            selected={value}
            calendar={preference.calendar}
            digits={preference.digits}
            onSelect={choose}
          />
        </ControlPlaceProvider>
      </PopoverContent>
    </Popover>
  );
}
