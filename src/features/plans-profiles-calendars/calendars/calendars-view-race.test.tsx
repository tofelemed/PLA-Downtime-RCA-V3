import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

vi.mock('./calendar-versions-view', () => ({ CalendarVersionsView: () => <p>Calendar versions</p> }));
vi.mock('./crews-view', () => ({ CrewsView: () => <p>Crews</p> }));

const { CalendarsView } = await import('./calendars-view');

/** A band control of the page: writes the unit to the address (react-router shows it in a transition). */
function UnitWriter() {
  const [, setParams] = useLatestSearchParams();
  const location = useLocation();
  return (
    <>
      <button type="button" onClick={() => setParams({ unitId: 'u1' })}>Pick unit</button>
      <output data-testid="where">{`${location.pathname}${location.search}`}</output>
    </>
  );
}

describe('Calendars & crews foot strip and the filter race', () => {
  it('"Next: Crews" keeps a unit picked just before it is clicked', () => {
    render(
      <MemoryRouter initialEntries={['/setup/calendars']}>
        <UnitWriter />
        <CalendarsView />
      </MemoryRouter>,
    );
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Pick unit' }));
      fireEvent.click(screen.getByRole('link', { name: 'Next: Crews →' }));
    });
    expect(screen.getByTestId('where')).toHaveTextContent('/setup/calendars?unitId=u1&view=crews');
  });
});
