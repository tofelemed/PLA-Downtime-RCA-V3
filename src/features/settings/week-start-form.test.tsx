import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { WeekStartForm } from './week-start-form';

describe('WeekStartForm (DT-10)', () => {
  it('saves Saturday for an Iranian plant; nothing to save until the choice changes', () => {
    const onSave = vi.fn();
    render(<WeekStartForm saved="monday" canEdit pending={false} error={null} onSave={onSave} />);
    expect(screen.getByTestId('save-week-start')).toBeDisabled();
    expect(screen.getByText('No change to save.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Saturday/ })).toHaveAccessibleDescription('(Iranian week: Saturday to Friday, weekend Thursday and Friday)');
    expect(screen.getByRole('radio', { name: /Monday/ })).toHaveAccessibleDescription('(ISO 8601 week: Monday to Sunday)');
    fireEvent.click(screen.getByRole('radio', { name: /Saturday/ }));
    fireEvent.click(screen.getByTestId('save-week-start'));
    expect(onSave).toHaveBeenCalledWith('saturday');
  });

  it('read-only users see the setting as text (no disabled radios); why is in the card help (page 62 ruling 5)', () => {
    render(<WeekStartForm saved="saturday" canEdit={false} pending={false} error={null} onSave={vi.fn()} />);
    // UI review 62.4: a row of the label/value list, as the other cards' facts
    expect(screen.getByText('First day of the week', { selector: 'dt' }).nextElementSibling).toHaveTextContent('Saturday');
    expect(screen.getByTestId('week-start-value')).toHaveTextContent('Saturday');
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByTestId('save-week-start')).toBeNull();
    expect(screen.queryByText(/Only a plant administrator/)).toBeNull();
  });

  it('a plain hint names only the last day of the week, each fact once (UI review 62.5)', () => {
    render(<WeekStartForm saved="saturday" canEdit pending={false} error={null} onSave={vi.fn()} />);
    expect(screen.getByRole('radio', { name: /Sunday/ })).toHaveAccessibleDescription('(to Saturday)');
    expect(screen.getByRole('radio', { name: /Tuesday/ })).toHaveAccessibleDescription('(to Monday)');
    expect(screen.getByRole('radio', { name: /Friday/ })).toHaveAccessibleDescription('(to Thursday)');
  });

  it('offers all seven days (owner 21 Oct 2026) and saves the one chosen', () => {
    const onSave = vi.fn();
    render(<WeekStartForm saved="saturday" canEdit pending={false} error={null} onSave={onSave} />);
    expect(screen.getAllByRole('radio')).toHaveLength(7);
    fireEvent.click(screen.getByRole('radio', { name: /Sunday/ }));
    fireEvent.click(screen.getByTestId('save-week-start'));
    expect(onSave).toHaveBeenCalledWith('sunday');
  });
});
