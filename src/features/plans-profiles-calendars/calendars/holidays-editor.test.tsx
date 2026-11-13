import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Holiday } from '@/api/v2/types/calendars';
import { HolidaysEditor } from './holidays-editor';

const REDUCED: Holiday = { date: '2026-10-29', name: 'Founders day', treatment: 'reduced', workingIntervals: [{ startLocal: '06:00', endLocal: '14:00' }] };

describe('holidays editor in the plant format (X25)', () => {
  it('the holiday date is the plant-format text entry with the calendar button', () => {
    render(<HolidaysEditor rows={[REDUCED]} errors={{}} readOnly={false} onChange={vi.fn()} />);
    const date = screen.getByLabelText('Date of holiday 1');
    expect(date).toHaveAttribute('type', 'text');
    expect(date).toHaveAttribute('placeholder', 'YYYY-MM-DD');
    expect(date).toHaveValue('2026-10-29');
    expect(screen.getByRole('button', { name: 'Open calendar for Date of holiday 1' })).toBeInTheDocument();
  });

  it('the working start and end are 24-hour HH:MM entries with their names; "1330" goes out as 13:30', () => {
    const onChange = vi.fn();
    render(<HolidaysEditor rows={[REDUCED]} errors={{}} readOnly={false} onChange={onChange} />);
    const start = screen.getByLabelText('Holiday 1 working start 1');
    const end = screen.getByLabelText('Holiday 1 working end 1');
    for (const field of [start, end]) {
      expect(field).toHaveAttribute('type', 'text');
      expect(field).toHaveAttribute('placeholder', 'HH:MM');
    }
    expect(start).toHaveValue('06:00');
    expect(end).toHaveValue('14:00');
    fireEvent.change(end, { target: { value: '1330' } });
    expect(onChange).toHaveBeenLastCalledWith([{ ...REDUCED, workingIntervals: [{ startLocal: '06:00', endLocal: '13:30' }] }]);
  });

  it('a read-only calendar disables its dates and times', () => {
    render(<HolidaysEditor rows={[REDUCED]} errors={{}} readOnly onChange={vi.fn()} />);
    expect(screen.getByLabelText('Date of holiday 1')).toBeDisabled();
    expect(screen.getByLabelText('Holiday 1 working start 1')).toBeDisabled();
    expect(screen.getByLabelText('Holiday 1 working end 1')).toBeDisabled();
  });
});
