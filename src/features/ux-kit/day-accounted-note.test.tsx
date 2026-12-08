import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { DayAccountedV2View } from '@/api/v2/types/reports';
import { DayAccountedNote } from './day-accounted-note';

const F4 = 'This day was recorded as one daily total, so there are no separate shift or crew figures. Open the day to see its totals.';

const day = (over: Partial<DayAccountedV2View> = {}): DayAccountedV2View => ({ unitId: 'u1', localDate: '2026-11-04', periodId: 'd1', planId: 'p1', ...over });

const renderNote = (days: DayAccountedV2View[]) =>
  render(
    <MemoryRouter>
      <DayAccountedNote days={days} />
    </MemoryRouter>,
  );

describe('DayAccountedNote (4.10a, F4)', () => {
  it('shows the F4 sentence and links the day to its period', () => {
    renderNote([day()]);
    expect(screen.getByText(F4)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '4 Nov 2026' })).toHaveAttribute('href', '/plans/p1/periods/d1');
  });

  it('a day without a plan opens its own page /periods/:id (owner, 8 Dec 2026)', () => {
    renderNote([day({ planId: null })]);
    expect(screen.getByTestId('day-accounted-day')).toHaveTextContent('4 Nov 2026');
    expect(screen.getByRole('link', { name: /4 Nov 2026/ }).getAttribute('href')).toMatch(/^\/periods\/[^/]+$/);
  });

  it('renders nothing without days', () => {
    renderNote([]);
    expect(screen.queryByTestId('day-accounted-note')).toBeNull();
  });
});
