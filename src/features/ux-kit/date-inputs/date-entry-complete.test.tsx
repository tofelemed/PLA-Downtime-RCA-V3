import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useState } from 'react';
import { CalendarPreferenceContext } from '@/lib/dates';
import { DateInput } from './date-input';
import { DateTimeInput } from './date-time-input';

vi.mock('@/features/settings/use-tenant-display-settings', () => ({ useActingTenant: () => ({ data: { weekStart: 'saturday' } }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const day = (iso: string) => document.querySelector(`[data-date="${iso}"]`) as HTMLElement;

function ControlledDate({ initial = '', onChange, ...rest }: { initial?: string; onChange: (v: string) => void; min?: string }) {
  const [value, setValue] = useState(initial);
  return <DateInput label="Due" value={value} onChange={(next) => { setValue(next); onChange(next); }} {...rest} />;
}

function ControlledDateTime({ initial, onChange }: { initial: string | null; onChange: (v: string | null) => void }) {
  const [value, setValue] = useState(initial);
  return <DateTimeInput label="Start" value={value} timeZone="UTC" onChange={(next) => { setValue(next); onChange(next); }} />;
}

/** A form with a submit button: Enter in a text field submits it unless the field holds Enter back. */
function InForm({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) {
  return (
    <form onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
      {children}
      <button type="submit">Save</button>
    </form>
  );
}

afterEach(() => vi.useRealTimers());

describe('every date field in the plant format by default (X25)', () => {
  it('DateInput is the plant-format text entry with the calendar button unless told otherwise', () => {
    render(<DateInput id="due" label="Due" value="2026-10-29" onChange={vi.fn()} />);
    const input = screen.getByLabelText('Due');
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveAttribute('id', 'due');
    expect(input).toHaveAttribute('placeholder', 'YYYY-MM-DD');
    expect(input).toHaveValue('2026-10-29');
    expect(screen.getByRole('button', { name: 'Open calendar for Due' })).toBeInTheDocument();
  });

  it('a caller may opt out of the calendar button or of the text entry', () => {
    const { unmount } = render(<DateInput label="Due" value="" calendarPicker={false} onChange={vi.fn()} />);
    expect(screen.getByLabelText('Due')).toHaveAttribute('type', 'text');
    expect(screen.queryByRole('button', { name: 'Open calendar for Due' })).toBeNull();
    unmount();
    render(<DateInput label="Due" value="" textEntry={false} onChange={vi.fn()} />);
    expect(screen.getByLabelText('Due')).toHaveAttribute('type', 'date');
  });

  it('without a fallback date the calendar opens on today on the plant clock', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-28T21:00:00.000Z')); // 29 Oct 00:30 in Tehran, the plant zone
    render(<DateInput label="Due" value="" onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open calendar for Due' }));
    expect(day('2026-10-29')).toHaveFocus();
  });
});

describe('a complete entry is taken as it is typed (ruling A)', () => {
  it('a full YYYY-MM-DD date reaches the caller without leaving the field; partial typing emits nothing', async () => {
    const onChange = vi.fn();
    render(<ControlledDate onChange={onChange} />);
    const input = screen.getByLabelText('Due');
    await userEvent.type(input, '2026-10-2');
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.type(input, '9');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith('2026-10-29');
    expect(input).toHaveFocus();
  });

  it('a full Jalali YYYY/MM/DD date is taken as typed too', async () => {
    const onChange = vi.fn();
    render(
      <CalendarPreferenceContext.Provider value={{ calendar: 'persian', digits: 'latin' }}>
        <ControlledDate onChange={onChange} />
      </CalendarPreferenceContext.Provider>,
    );
    await userEvent.type(screen.getByLabelText('Due'), '1405/07/2');
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('Due'), '0');
    expect(onChange).toHaveBeenLastCalledWith('2026-10-12');
  });

  it('a short or invalid date waits for the field to be left, then shows its message', async () => {
    const onChange = vi.fn();
    render(<ControlledDate onChange={onChange} />);
    const input = screen.getByLabelText('Due');
    await userEvent.type(input, '2026-02-30');
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-invalid', 'false');
    fireEvent.blur(input);
    expect(screen.getByText('Use YYYY-MM-DD, e.g. 2026-10-17')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    await userEvent.clear(input);
    await userEvent.type(input, '2026-10-5');
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith('2026-10-05');
    expect(input).toHaveValue('2026-10-05');
  });

  it('a complete date outside the bounds is not taken while typing; leaving the field says why', async () => {
    const onChange = vi.fn();
    render(<ControlledDate onChange={onChange} min="2026-10-10" />);
    const input = screen.getByLabelText('Due');
    await userEvent.type(input, '2026-10-01');
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(screen.getByText('Enter a date on or after 2026-10-10')).toBeInTheDocument();
  });

  it('a full HH:MM or HHMM time is taken as typed; a partial one emits nothing', async () => {
    const onChange = vi.fn();
    render(<ControlledDateTime initial="2026-10-29T00:00:00.000Z" onChange={onChange} />);
    const time = screen.getByLabelText('Start time');
    await userEvent.clear(time);
    await userEvent.type(time, '08:3');
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.type(time, '0');
    expect(onChange).toHaveBeenLastCalledWith('2026-10-29T08:30:00.000Z');
    await userEvent.clear(time);
    await userEvent.type(time, '093');
    expect(onChange).toHaveBeenCalledTimes(1);
    await userEvent.type(time, '0');
    expect(time).toHaveValue('09:30');
    expect(onChange).toHaveBeenLastCalledWith('2026-10-29T09:30:00.000Z');
  });

  it('a complete date opens the time at once, without leaving the date', () => {
    render(<ControlledDateTime initial={null} onChange={vi.fn()} />);
    expect(screen.getByLabelText('Start time')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-10-29' } });
    expect(screen.getByLabelText('Start time')).toBeEnabled();
    expect(screen.getByLabelText('Start time')).toHaveValue('00:00');
  });
});

describe('Enter in a form (follow-up on concern 2)', () => {
  it('a date already taken lets Enter submit the form', async () => {
    const onSubmit = vi.fn();
    render(<InForm onSubmit={onSubmit}><ControlledDate onChange={vi.fn()} /></InForm>);
    await userEvent.type(screen.getByLabelText('Due'), '2026-10-29{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('a date still to be taken holds Enter back, takes the value, and the next Enter submits', async () => {
    const onSubmit = vi.fn();
    const onChange = vi.fn();
    render(<InForm onSubmit={onSubmit}><ControlledDate onChange={onChange} /></InForm>);
    const input = screen.getByLabelText('Due');
    await userEvent.type(input, '2026-10-5{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenLastCalledWith('2026-10-05');
    expect(input).toHaveValue('2026-10-05');
    await userEvent.type(input, '{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('an invalid date holds Enter back and shows its message', async () => {
    const onSubmit = vi.fn();
    render(<InForm onSubmit={onSubmit}><ControlledDate onChange={vi.fn()} /></InForm>);
    await userEvent.type(screen.getByLabelText('Due'), '29/10/2026{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Use YYYY-MM-DD, e.g. 2026-10-17')).toBeInTheDocument();
  });

  it('a time already taken lets Enter submit; one still to be taken holds it back', async () => {
    const onSubmit = vi.fn();
    render(<InForm onSubmit={onSubmit}><ControlledDateTime initial="2026-10-29T00:00:00.000Z" onChange={vi.fn()} /></InForm>);
    const time = screen.getByLabelText('Start time');
    await userEvent.clear(time);
    await userEvent.type(time, '8:30{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(time).toHaveValue('08:30');
    await userEvent.type(time, '{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
