import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CalendarPopover } from './calendar-popover';
import { DateInput } from './date-input';
import { DateRangeInput } from './date-range-input';
import { DateTimeInput } from './date-time-input';
import type { InstantRange } from './date-input-model';

const RANGE: InstantRange = { from: '2026-10-01T00:00:00.000Z', to: '2026-10-13T00:00:00.000Z' };
const calendarButton = (label: string) => screen.getByRole('button', { name: `Open calendar for ${label}` });

/** P01 D3: every control is 32 px (40 px below 768 px); `compact` no longer changes a height. */
describe('CalendarPopover', () => {
  it('is the 32 px icon button', () => {
    render(<CalendarPopover label="From" value="2026-10-15" onSelect={vi.fn()} calendar="gregorian" digits="latin" weekStart="saturday" fallbackDate="2026-10-15" />);
    expect(calendarButton('From')).toHaveClass('h-8', 'w-8', 'max-md:h-10');
    expect(calendarButton('From')).not.toHaveClass('h-9');
  });
});

describe('DateInput compact option', () => {
  it('the field and its calendar button are 32 px with or without `compact`', () => {
    const { unmount } = render(<DateInput label="Day" value="2026-10-12" onChange={vi.fn()} calendarPicker={{ weekStart: 'saturday', fallbackDate: '2026-10-12' }} />);
    expect(screen.getByLabelText('Day')).toHaveClass('h-8');
    expect(calendarButton('Day')).toHaveClass('h-8');
    unmount();
    render(<DateInput label="Day" value="2026-10-12" onChange={vi.fn()} calendarPicker={{ weekStart: 'saturday', fallbackDate: '2026-10-12' }} compact />);
    expect(screen.getByLabelText('Day')).toHaveClass('h-8');
    expect(screen.getByLabelText('Day')).not.toHaveClass('h-9');
    expect(calendarButton('Day')).toHaveClass('h-8');
  });

  it('the compact Solar Hijri field is 32 px', () => {
    render(<DateInput label="Day" value="2026-10-12" onChange={vi.fn()} calendar="persian" compact />);
    expect(screen.getByLabelText('Day')).toHaveClass('h-8');
  });

  it('a compact typed date is as wide as a 10-character date, not the whole column (UI review X1)', () => {
    const { unmount } = render(<DateInput label="Day" value="2026-10-12" onChange={vi.fn()} textEntry compact />);
    expect(screen.getByLabelText('Day')).toHaveClass('md:w-[7.5rem]');
    unmount();
    render(<DateInput label="Day" value="2026-10-12" onChange={vi.fn()} textEntry />);
    expect(screen.getByLabelText('Day')).not.toHaveClass('md:w-[7.5rem]');
  });

  it('below md the input text is 16 px, so the compact field is wider there and "YYYY-MM-DD" is never clipped (batch B2 check)', () => {
    render(<DateInput label="Day" value="" onChange={vi.fn()} textEntry compact />);
    expect(screen.getByLabelText('Day')).toHaveClass('w-[8.5rem]', 'md:w-[7.5rem]');
  });
});

describe('DateRangeInput toolbar option', () => {
  it('default: a visible legend, "To (inclusive)" and no compact fields', () => {
    render(<DateRangeInput label="Period" value={RANGE} timeZone="UTC" onChange={vi.fn()} />);
    const fieldset = screen.getByRole('group', { name: 'Period' });
    expect(fieldset).not.toHaveClass('contents');
    expect(fieldset.querySelector('legend')).not.toHaveClass('sr-only');
    expect(screen.getByLabelText('To (inclusive)')).toHaveClass('h-8');
  });

  it('`toolbar`: the fieldset takes no box, From and To share one row that never splits (UI review X1), the legend is screen-reader only and the fields are 32 px', () => {
    render(<DateRangeInput label="Period" value={RANGE} timeZone="UTC" toLabel="To" calendarPicker weekStart="saturday" toolbar onChange={vi.fn()} />);
    const fieldset = screen.getByRole('group', { name: 'Period' });
    expect(fieldset).toHaveClass('contents');
    const row = fieldset.firstElementChild?.nextElementSibling as HTMLElement;
    expect(row).toHaveClass('flex', 'flex-nowrap');
    expect(row).toContainElement(screen.getByLabelText('From'));
    expect(row).toContainElement(screen.getByLabelText('To'));
    expect(fieldset.querySelector('legend')).toHaveClass('sr-only');
    expect(screen.getByLabelText('From')).toHaveClass('h-8');
    expect(screen.getByLabelText('To')).toHaveClass('h-8');
    expect(calendarButton('From')).toHaveClass('h-8');
    expect(calendarButton('To')).toHaveClass('h-8');
  });
});

describe('DateTimeInput compact option', () => {
  it('the date and time fields are 32 px without `compact`', () => {
    render(<DateTimeInput label="Observed at" value="2026-10-12T08:30:00.000Z" timeZone="UTC" onChange={vi.fn()} />);
    expect(screen.getByLabelText('Observed at date')).toHaveClass('h-8');
    expect(screen.getByLabelText('Observed at time')).toHaveClass('h-8');
  });

  it('and with `compact`, the time 8 rem wide', () => {
    render(<DateTimeInput label="Observed at" value="2026-10-12T08:30:00.000Z" timeZone="UTC" onChange={vi.fn()} compact />);
    expect(screen.getByLabelText('Observed at date')).toHaveClass('h-8');
    expect(screen.getByLabelText('Observed at time')).toHaveClass('h-8', 'w-[8rem]');
  });
});
