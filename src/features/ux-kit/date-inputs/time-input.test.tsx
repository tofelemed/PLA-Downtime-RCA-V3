import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { FormField } from '../form-field';
import { TimeInput } from './time-input';

function Controlled({ initial, onChange, error }: { initial: string; onChange: (v: string) => void; error?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <FormField id="day-start" label="Day start" hint="Plant time, e.g. 00:00" error={error}>
      <TimeInput id="day-start" value={value} data-testid="day-start" onChange={(next) => { setValue(next); onChange(next); }} />
    </FormField>
  );
}

describe('TimeInput: the shared 24-hour time entry (X25)', () => {
  it('is named by its form-field label and keeps its id and test id', () => {
    render(<Controlled initial="06:00" onChange={vi.fn()} />);
    const input = screen.getByLabelText('Day start');
    expect(input).toHaveAttribute('id', 'day-start');
    expect(input).toBe(screen.getByTestId('day-start'));
    expect(input).toHaveAttribute('placeholder', 'HH:MM');
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveValue('06:00');
    expect(input).toHaveAccessibleDescription('Plant time, e.g. 00:00');
  });

  it('takes a complete HH:MM at once and normalises HHMM', () => {
    const onChange = vi.fn();
    render(<Controlled initial="06:00" onChange={onChange} />);
    const input = screen.getByLabelText('Day start');
    fireEvent.change(input, { target: { value: '0530' } });
    expect(onChange).toHaveBeenLastCalledWith('05:30');
    expect(input).toHaveValue('05:30');
  });

  it('an invalid time shows its own message beside the field hint and is invalid; nothing reaches the caller', () => {
    const onChange = vi.fn();
    render(<Controlled initial="06:00" onChange={onChange} />);
    const input = screen.getByLabelText('Day start');
    fireEvent.change(input, { target: { value: '7:5' } });
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(/Enter the time as HH:MM \(24-hour\)\./);
  });

  it("the form field's own error marks it invalid too", () => {
    render(<Controlled initial="06:00" onChange={vi.fn()} error="Day start is required" />);
    const input = screen.getByLabelText('Day start');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Day start is required');
  });

  it('can be named by aria-label alone (a row of working windows)', () => {
    render(<TimeInput ariaLabel="Holiday 1 working start 1" value="" onChange={vi.fn()} />);
    expect(screen.getByLabelText('Holiday 1 working start 1')).toHaveValue('');
  });
});
