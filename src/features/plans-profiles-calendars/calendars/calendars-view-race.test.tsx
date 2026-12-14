import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('./calendar-versions-view', () => ({ CalendarVersionsView: () => <p>Calendar versions</p> }));
vi.mock('./crews-view', () => ({ CrewsView: () => <p>Crews</p> }));

const { CalendarsView } = await import('./calendars-view');
const { ShiftsRatesTabs } = await import('../components/shifts-rates-tabs');

const at = (path: string, node: JSX.Element) => render(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>);

// owner 14 Dec 2026: Calendars and Crews are tabs of Shifts & rates in the header; no "Views" row on the page
describe('Calendars & crews views and their tabs', () => {
  it('?view=crews shows the crews, else the calendar versions; no Views row', () => {
    const view = at('/setup/calendars?view=crews', <CalendarsView />);
    expect(screen.getByText('Crews')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Views' })).toBeNull();
    view.unmount();
    at('/setup/calendars?unitId=u1', <CalendarsView />);
    expect(screen.getByText('Calendar versions')).toBeInTheDocument();
  });

  it('every tab keeps the chosen unit', () => {
    actAs('SuperAdmin');
    at('/setup/calendars?unitId=u1', <ShiftsRatesTabs current="calendars" unitId="u1" />);
    expect(screen.getByTestId('tab-calendars')).toHaveAttribute('href', '/setup/calendars?unitId=u1');
    expect(screen.getByTestId('tab-crews')).toHaveAttribute('href', '/setup/calendars?unitId=u1&view=crews');
    expect(screen.getByTestId('tab-profiles').getAttribute('href')).toContain('unitId=u1');
  });
});
