import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { WeekStart } from '@/api/v2/types/administration';
import { type CalendarSystem, type DigitSystem, useCalendarPreference } from '@/lib/dates';
import { UiIcon } from '@/lib/icons';
import { useActingTenant } from '@/features/settings/use-tenant-display-settings';
import { DataState } from '@/features/ux-kit/data-state';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { plantToday } from '@/lib/dates/zoned-time';
import { CalendarMonthGrid } from './calendar-month-grid';
import { type CalendarMonth, firstDayOf, monthOfDate, monthTitle, shiftMonth } from './calendar-month-model';
import { ControlPlaceProvider } from '../controls/control-place';

/** Props of {@link CalendarPopover}. Dates are ISO `YYYY-MM-DD` whatever calendar is shown. */
export interface CalendarPopoverProps {
  /** the field's label: the button reads "Open calendar for <label>" */
  label: string;
  /** `YYYY-MM-DD` or `''` */
  value: string;
  onSelect: (isoDate: string) => void;
  /** defaults to the plant preference (`useCalendarPreference()`) */
  calendar?: CalendarSystem;
  digits?: DigitSystem;
  /** first day of the week (`saturday` …); defaults to the acting plant's week start (the grid waits for it) */
  weekStart?: WeekStart;
  /** the date shown when `value` is empty; defaults to today on the plant clock (read only while the calendar is open) */
  fallbackDate?: string;
  disabled?: boolean;
}

/**
 * A calendar button beside a date field: opens a month grid in the plant calendar (Gregorian or Solar
 * Hijri) and digits. Choosing a day (click or Enter) writes it and closes; Esc closes; focus returns to
 * the button.
 */
export function CalendarPopover({ label, value, onSelect, weekStart, fallbackDate, disabled, ...shown }: CalendarPopoverProps) {
  const preference = useCalendarPreference();
  const [open, setOpen] = useState(false);
  const opening = value || fallbackDate;
  const panel = {
    weekStart,
    selected: value,
    calendar: shown.calendar ?? preference.calendar,
    digits: shown.digits ?? preference.digits,
    onSelect: (isoDate: string) => {
      setOpen(false);
      onSelect(isoDate);
    },
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="icon" className="shrink-0" aria-label={`Open calendar for ${label}`} disabled={disabled}>
          <UiIcon.datePicker className="h-4 w-4" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-3" onOpenAutoFocus={(event) => event.preventDefault()}>
        <ControlPlaceProvider place={null}>
          <CalendarPanelFor {...panel} opening={opening} />
        </ControlPlaceProvider>
      </PopoverContent>
    </Popover>
  );
}

/** The month grid a calendar trigger opens on: `opening` (the value or a fallback date), else today on the plant clock. */
export function CalendarPanelFor({ opening, ...panel }: Omit<PanelProps, 'value'> & { opening?: string; weekStart?: WeekStart }) {
  return opening ? <WeekPanel {...panel} value={opening} /> : <PlantTodayPanel {...panel} />;
}

interface PanelProps {
  /** the date the grid opens on */
  value: string;
  selected: string;
  calendar: CalendarSystem;
  digits: DigitSystem;
  onSelect: (isoDate: string) => void;
}

/** `weekStart` when given, else the acting plant's week start (read only while the calendar is open). */
function WeekPanel({ weekStart, ...props }: PanelProps & { weekStart?: WeekStart }) {
  return weekStart ? <CalendarPanel {...props} weekStart={weekStart} /> : <PlantWeekPanel {...props} />;
}

/** Waits for the plant's own week start: there is no default week (Task 1.6, A26); a failed read says so with Retry. */
function PlantWeekPanel(props: PanelProps) {
  const tenant = useActingTenant();
  const weekStart = tenant.data?.weekStart;
  if (!weekStart && tenant.isError) {
    return (
      <div className="p-2">
        <DataState state="error" error={tenant.error} onRetry={() => void tenant.refetch()} />
      </div>
    );
  }
  if (!weekStart) {
    return (
      <p role="status" className="p-2 text-sm text-muted-foreground">
        Loading the plant week…
      </p>
    );
  }
  return <CalendarPanel {...props} weekStart={weekStart} />;
}

/** An empty field without a fallback date opens on today on the plant clock (X25). */
function PlantTodayPanel(props: Omit<PanelProps, 'value'> & { weekStart?: WeekStart }) {
  const { timezone } = usePlantTimezone();
  return <WeekPanel {...props} value={plantToday(timezone)} />;
}

function CalendarPanel({ value, selected, calendar, digits, weekStart, onSelect }: PanelProps & { weekStart: WeekStart }) {
  const [active, setActive] = useState(value);
  const [month, setMonth] = useState<CalendarMonth>(() => monthOfDate(value, calendar));
  const moveActive = (isoDate: string) => {
    setActive(isoDate);
    setMonth(monthOfDate(isoDate, calendar));
  };
  const page = (count: number) => {
    const next = shiftMonth(month, count);
    setMonth(next);
    setActive(firstDayOf(next, calendar));
  };
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Previous month" onClick={() => page(-1)}>
          <UiIcon.previous className="h-4 w-4" aria-hidden />
        </Button>
        <span className="text-sm font-medium" aria-hidden>
          {monthTitle(month, calendar, digits)}
        </span>
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Next month" onClick={() => page(1)}>
          <UiIcon.next className="h-4 w-4" aria-hidden />
        </Button>
      </div>
      <CalendarMonthGrid
        month={month}
        calendar={calendar}
        digits={digits}
        weekStart={weekStart}
        selected={selected}
        active={active}
        onActiveChange={moveActive}
        onSelect={onSelect}
      />
    </div>
  );
}
