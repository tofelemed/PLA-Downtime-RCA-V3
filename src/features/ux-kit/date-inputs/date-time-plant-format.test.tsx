import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CalendarPreferenceContext } from '@/lib/dates';
import { DateTimeInput } from './date-time-input';
import { DateRangeInput } from './date-range-input';

vi.mock('@/features/settings/use-tenant-display-settings', () => ({ useActingTenant: () => ({ data: { weekStart: 'saturday' } }) }));

const TIME_ERROR = 'Enter the time as HH:MM (24-hour).';
const day = (iso: string) => document.querySelector(`[data-date="${iso}"]`) as HTMLElement;
const typeAndBlur = (input: HTMLElement, value: string) => {
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};

afterEach(() => vi.useRealTimers());

describe('DateTimeInput date part in the plant format (X23)', () => {
  it('is the plant-format text entry with a calendar button, as the band date fields', () => {
    render(<DateTimeInput label="Start" value="2026-10-29T08:30:00.000Z" timeZone="UTC" onChange={vi.fn()} />);
    const date = screen.getByLabelText('Start date');
    expect(date).toHaveAttribute('type', 'text');
    expect(date).toHaveAttribute('placeholder', 'YYYY-MM-DD');
    expect(date).toHaveValue('2026-10-29');
    expect(screen.getByRole('button', { name: 'Open calendar for Start date' })).toBeInTheDocument();
  });

  it('a Jalali plant keeps its YYYY/MM/DD text field', () => {
    render(<DateTimeInput label="Start" value="2026-10-11T20:30:00.000Z" timeZone="Asia/Tehran" calendar="persian" onChange={vi.fn()} />);
    expect(screen.getByLabelText('Start date')).toHaveAttribute('placeholder', 'YYYY/MM/DD');
    expect(screen.getByLabelText('Start date')).toHaveValue('1405/07/20');
  });

  it('the calendar opens on the field date', () => {
    render(<DateTimeInput label="Start" value="2026-10-12T06:00:00.000Z" timeZone="UTC" onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open calendar for Start date' }));
    expect(day('2026-10-12')).toHaveFocus();
    expect(day('2026-10-12').closest('td')).toHaveAttribute('aria-selected', 'true');
  });

  it('an empty field opens on today on the plant clock in its zone, not the UTC or browser day', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-28T21:00:00.000Z')); // 29 Oct 00:30 in Tehran
    render(<DateTimeInput label="Start" value={null} timeZone="Asia/Tehran" onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open calendar for Start date' }));
    expect(day('2026-10-29')).toHaveFocus();
  });

  it('picking a day in the calendar emits that plant day at 00:00 in UTC', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-28T21:00:00.000Z'));
    const onChange = vi.fn();
    render(<DateTimeInput label="Start" value={null} timeZone="Asia/Tehran" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open calendar for Start date' }));
    fireEvent.click(day('2026-10-15'));
    expect(onChange).toHaveBeenLastCalledWith('2026-10-14T20:30:00.000Z');
    expect(screen.getByLabelText('Start date')).toHaveValue('2026-10-15');
    expect(screen.getByLabelText('Start time')).toHaveValue('00:00');
  });

  it('a typed date commits on blur and fills 00:00', () => {
    const onChange = vi.fn();
    render(<DateTimeInput label="Start" value={null} timeZone="UTC" onChange={onChange} />);
    typeAndBlur(screen.getByLabelText('Start date'), '2026-10-29');
    expect(onChange).toHaveBeenLastCalledWith('2026-10-29T00:00:00.000Z');
    expect(screen.getByLabelText('Start time')).toHaveValue('00:00');
  });

  it('compact: the date and its calendar button are h-9 and the date is sized to its 10 characters', () => {
    render(<DateTimeInput label="Start" value="2026-10-29T08:30:00.000Z" timeZone="UTC" compact onChange={vi.fn()} />);
    expect(screen.getByLabelText('Start date')).toHaveClass('h-9', 'md:w-[7.5rem]');
    expect(screen.getByRole('button', { name: 'Open calendar for Start date' })).toHaveClass('h-9');
  });
});

describe('DateTimeInput time part on the 24-hour clock (X23)', () => {
  it('is a 24-hour text entry: HH:MM placeholder, numeric keyboard, five characters, same width', () => {
    render(<DateTimeInput label="Start" value="2026-10-29T08:30:00.000Z" timeZone="UTC" onChange={vi.fn()} />);
    const time = screen.getByLabelText('Start time');
    expect(time).toHaveAttribute('type', 'text');
    expect(time).toHaveAttribute('placeholder', 'HH:MM');
    expect(time).toHaveAttribute('inputmode', 'numeric');
    expect(time).toHaveAttribute('maxlength', '5');
    expect(time).toHaveClass('w-[8rem]');
    expect(time).toHaveValue('08:30');
  });

  it('a time after noon reads on the 24-hour clock', () => {
    render(<DateTimeInput label="Start" value="2026-10-29T15:05:00.000Z" timeZone="UTC" onChange={vi.fn()} />);
    expect(screen.getByLabelText('Start time')).toHaveValue('15:05');
  });

  it('"0830" normalises to 08:30 on blur and reaches the caller as the UTC instant', () => {
    const onChange = vi.fn();
    render(<DateTimeInput label="Start" value="2026-10-29T00:00:00.000Z" timeZone="Asia/Tehran" onChange={onChange} />);
    const time = screen.getByLabelText('Start time');
    typeAndBlur(time, '0830');
    expect(time).toHaveValue('08:30');
    expect(onChange).toHaveBeenLastCalledWith('2026-10-29T05:00:00.000Z');
  });

  it('"8:30" and Enter commit the same way', () => {
    const onChange = vi.fn();
    render(<DateTimeInput label="Start" value="2026-10-29T00:00:00.000Z" timeZone="UTC" onChange={onChange} />);
    const time = screen.getByLabelText('Start time');
    fireEvent.change(time, { target: { value: '8:30' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(time, { key: 'Enter' });
    expect(time).toHaveValue('08:30');
    expect(onChange).toHaveBeenLastCalledWith('2026-10-29T08:30:00.000Z');
  });

  it('an invalid time shows its message under the field, is described by it and changes nothing upstream', () => {
    const onChange = vi.fn();
    render(<DateTimeInput label="Start" value="2026-10-29T08:30:00.000Z" timeZone="UTC" onChange={onChange} />);
    const time = screen.getByLabelText('Start time');
    typeAndBlur(time, '25:00');
    expect(onChange).not.toHaveBeenCalled();
    expect(time).toHaveValue('25:00');
    expect(time).toHaveAttribute('aria-invalid', 'true');
    const error = screen.getByText(TIME_ERROR);
    expect(time.getAttribute('aria-describedby')).toContain(error.id);
    typeAndBlur(time, '09:15');
    expect(screen.queryByText(TIME_ERROR)).toBeNull();
    expect(time).toHaveAttribute('aria-invalid', 'false');
    expect(onChange).toHaveBeenLastCalledWith('2026-10-29T09:15:00.000Z');
  });

  it('a cleared time keeps the time it had (only a valid HH:MM reaches the caller)', () => {
    const onChange = vi.fn();
    render(<DateTimeInput label="Start" value="2026-10-29T08:30:00.000Z" timeZone="UTC" onChange={onChange} />);
    const time = screen.getByLabelText('Start time');
    typeAndBlur(time, '');
    expect(onChange).not.toHaveBeenCalled();
    expect(time).toHaveValue('08:30');
    expect(time).toHaveAttribute('aria-invalid', 'false');
  });

  it('shows and reads the plant digits, as the date does', () => {
    const onChange = vi.fn();
    render(
      <CalendarPreferenceContext.Provider value={{ calendar: 'persian', digits: 'persian' }}>
        <DateTimeInput label="Start" value="2026-10-12T05:00:00.000Z" timeZone="Asia/Tehran" onChange={onChange} />
      </CalendarPreferenceContext.Provider>,
    );
    expect(screen.getByLabelText('Start date')).toHaveValue('۱۴۰۵/۰۷/۲۰');
    const time = screen.getByLabelText('Start time');
    expect(time).toHaveValue('۰۸:۳۰');
    typeAndBlur(time, '۰۹:۱۵');
    expect(time).toHaveValue('۰۹:۱۵');
    expect(onChange).toHaveBeenLastCalledWith('2026-10-12T05:45:00.000Z');
  });

  it('a new value from outside replaces the typed text and clears its error', () => {
    const { rerender } = render(<DateTimeInput label="Start" value="2026-10-29T08:30:00.000Z" timeZone="UTC" onChange={vi.fn()} />);
    typeAndBlur(screen.getByLabelText('Start time'), '99');
    rerender(<DateTimeInput label="Start" value="2026-10-29T10:00:00.000Z" timeZone="UTC" onChange={vi.fn()} />);
    expect(screen.getByLabelText('Start time')).toHaveValue('10:00');
    expect(screen.queryByText(TIME_ERROR)).toBeNull();
  });
});

describe('DateRangeInput datetime mode (X23)', () => {
  it('uses the same plant-format date and 24-hour time entries', () => {
    render(<DateRangeInput label="Window" mode="datetime" value={{ from: '2026-10-12T06:00:00.000Z', to: null }} timeZone="UTC" onChange={vi.fn()} />);
    expect(screen.getByLabelText('From date')).toHaveAttribute('placeholder', 'YYYY-MM-DD');
    expect(screen.getByLabelText('From time')).toHaveAttribute('placeholder', 'HH:MM');
    expect(screen.getByLabelText('From time')).toHaveValue('06:00');
    expect(screen.getByLabelText('To time')).toBeDisabled();
  });
});
