import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { StepForm, useSteps, type StepOutcome } from './index';

function Harness({ onSubmit = vi.fn(), outcome = null }: { onSubmit?: () => void; outcome?: StepOutcome | null }) {
  const state = useSteps(3);
  const [unit, setUnit] = useState('');
  return (
    <StepForm
      state={state}
      submitLabel="Create event"
      onSubmit={onSubmit}
      outcome={outcome}
      steps={[
        { key: 'event', label: 'Event', content: <input aria-label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} />, blockedReason: unit ? null : 'Choose a unit.' },
        { key: 'time', label: 'Time', content: <p>Time fields</p> },
        { key: 'review', label: 'Review', content: <p>Review</p> },
      ]}
    />
  );
}

describe('StepForm', () => {
  it('opens Next only when the step is complete, and says why while it is closed', () => {
    render(<Harness />);
    const next = screen.getByRole('button', { name: 'Next' });
    expect(next).toBeDisabled();
    expect(next).toHaveAccessibleDescription('Choose a unit.');
    fireEvent.change(screen.getByLabelText('Unit'), { target: { value: 'EXT1' } });
    expect(next).toBeEnabled();
    expect(screen.queryByTestId('disabled-reason')).toBeNull();
  });

  it('walks forward and back; a reached step reopens from the indicator, a later one does not', () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('Unit'), { target: { value: 'EXT1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Time fields')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Review/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('Unit')).toHaveValue('EXT1');
    fireEvent.click(screen.getByRole('button', { name: /Time/ }));
    expect(screen.getByText('Time fields')).toBeInTheDocument();
  });

  it('saves from the last step with the primary button', () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Unit'), { target: { value: 'EXT1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create event' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('shows the result in place of the steps: success with its actions, failure as an alert', () => {
    const { unmount } = render(<Harness outcome={{ kind: 'success', title: 'Event created', actions: <button type="button">Open event</button> }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Event created');
    expect(screen.getByRole('button', { name: 'Open event' })).toBeInTheDocument();
    expect(screen.queryByTestId('step-indicator')).toBeNull();
    unmount();
    render(<Harness outcome={{ kind: 'error', title: 'Event not saved', detail: 'The unit is retired.' }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Event not savedThe unit is retired.');
  });
});
