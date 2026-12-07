import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { WeekendDaysForm } from './weekend-days-form';

const box = (day: string) => screen.getByRole('checkbox', { name: day });

describe('WeekendDaysForm (Task 1.6, A19)', () => {
  // the checkboxes (Radix) measure themselves
  beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); }));
  afterEach(() => vi.unstubAllGlobals());

  it('ticks the saved days Monday to Sunday; saves the choice in ISO order once it changes', () => {
    const onSave = vi.fn();
    render(<WeekendDaysForm saved={[6, 7]} canEdit pending={false} error={null} onSave={onSave} />);
    expect(screen.getAllByRole('checkbox').map((item) => item.getAttribute('aria-label'))).toEqual([
      'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
    ]);
    expect(box('Saturday')).toBeChecked();
    expect(screen.getByTestId('save-weekend-days')).toBeDisabled();
    expect(screen.getByText('No change to save.')).toBeInTheDocument();
    for (const day of ['Friday', 'Thursday', 'Saturday', 'Sunday']) fireEvent.click(box(day));
    fireEvent.click(screen.getByTestId('save-weekend-days'));
    expect(onSave).toHaveBeenCalledWith([4, 5]);
  });

  it('ticking all seven days is refused with "Leave at least one working day"', () => {
    const onSave = vi.fn();
    render(<WeekendDaysForm saved={[4, 5]} canEdit pending={false} error={null} onSave={onSave} />);
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Saturday', 'Sunday']) fireEvent.click(box(day));
    expect(screen.getByText('Leave at least one working day')).toBeInTheDocument();
    expect(screen.getByTestId('save-weekend-days')).toBeDisabled();
    fireEvent.click(screen.getByTestId('save-weekend-days'));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('a plant may have no weekend: unticking every day saves an empty list', () => {
    const onSave = vi.fn();
    render(<WeekendDaysForm saved={[4, 5]} canEdit pending={false} error={null} onSave={onSave} />);
    fireEvent.click(box('Thursday'));
    fireEvent.click(box('Friday'));
    fireEvent.click(screen.getByTestId('save-weekend-days'));
    expect(onSave).toHaveBeenCalledWith([]);
  });

  it('read-only users see the days as text, no checkboxes', () => {
    const { rerender } = render(<WeekendDaysForm saved={[4, 5]} canEdit={false} pending={false} error={null} onSave={vi.fn()} />);
    expect(screen.getByText('Weekend days', { selector: 'dt' }).nextElementSibling).toHaveTextContent('Thursday, Friday');
    expect(screen.queryByRole('checkbox')).toBeNull();
    rerender(<WeekendDaysForm saved={[]} canEdit={false} pending={false} error={null} onSave={vi.fn()} />);
    expect(screen.getByTestId('weekend-days-value')).toHaveTextContent('No weekend');
  });
});
