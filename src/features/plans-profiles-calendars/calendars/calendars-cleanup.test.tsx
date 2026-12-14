import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));

const REFS = {
  timezone: 'Asia/Tehran',
  timezoneIsFallback: false,
  unitOptions: [{ value: 'u1', label: 'Unit 1' }],
  productOptions: [],
  siteOptions: [],
  defaultSiteId: 's1',
  unitName: () => 'Unit 1',
  productName: () => 'HDPE',
  loading: false,
};
vi.mock('../hooks/use-planning-refs', () => ({ usePlanningRefs: () => REFS }));
vi.mock('../hooks/use-plant-week-start', () => ({ usePlantWeekStart: () => 'saturday' }));
// the plant's today (never a UTC date) is where an empty date's calendar opens
const { plantTodayMock } = vi.hoisted(() => ({ plantTodayMock: vi.fn((tz: string) => (tz === 'Asia/Tehran' ? '2031-03-15' : '2031-07-01')) }));
vi.mock('@/lib/dates/zoned-time', async (original) => ({ ...(await original<typeof import('@/lib/dates/zoned-time')>()), plantToday: plantTodayMock }));

const { PlanningPage } = await import('../planning-page');
const { NewCalendarVersionPage } = await import('./calendar-editor-page');

const CREW = { id: 'crew-1', siteId: 's1', name: 'Crew A', rowVersion: 1, createdAt: '' };

function open(at = '/setup/calendars') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path="/setup/calendars" element={<PlanningPage view="calendars" />} />
          <Route path="/planning/calendars/new" element={<NewCalendarVersionPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The dialogs' Cancel and primary buttons, in order. */
const footerLabels = (dialog: HTMLElement) => within(within(dialog).getByTestId('form-buttons')).getAllByRole('button').map((b) => b.textContent);

describe('Calendars & crews cleanup', () => {
  let crews: unknown[];
  beforeEach(() => {
    actAs('SuperAdmin');
    crews = [CREW];
    stubV2Fetch((call) => {
      if (call.method !== 'GET') return undefined;
      if (call.url.pathname.endsWith('/crews')) return jsonResponse(200, listPage(crews));
      // the calendar popover waits for the plant's own week start (Task 1.6)
      if (call.url.pathname === '/api/v2/tenants/tenant-a') return jsonResponse(200, { id: 'tenant-a', name: 'HDPE', calendarSystem: 'gregorian', digits: 'latin', weekStart: 'saturday', weekendDays: [4, 5] });
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('crews: the Crew rotations card shows a centred empty state until a crew is chosen; its help is the card help (page 52)', async () => {
    open('/setup/calendars?view=crews');
    expect(await screen.findByText('No crew chosen')).toBeInTheDocument();
    expect(screen.getByTestId('crew-empty')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'About this card: Crew rotations' })).toBeInTheDocument();
  });

  it('crews: without any crew the card says so', async () => {
    crews = [];
    open('/setup/calendars?view=crews');
    expect(await screen.findByText('No crews')).toBeInTheDocument();
  });

  it('Add crew: one description line under the title (C10), name focused, missing name under the field, Cancel then Add crew, Esc closes', async () => {
    open('/setup/calendars?view=crews');
    await screen.findByText('No crew chosen');
    fireEvent.click(screen.getByTestId('crew-add'));
    const dialog = await screen.findByRole('dialog', { name: 'Add crew' });
    expect(dialog).toHaveAccessibleDescription('Crews only label shifts; they never change shift times.');
    expect(within(dialog).queryByRole('button', { name: 'About this entry' })).toBeNull();
    // one button whose name contains the title (e2e finds the primary by a substring of its name)
    expect(within(dialog).getAllByRole('button').filter((b) => /add crew/i.test(b.getAttribute('aria-label') ?? b.textContent ?? ''))).toHaveLength(1);
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByLabelText(/Crew name/)));
    expect(footerLabels(dialog)).toEqual(['Cancel', 'Add crew']);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add crew' }));
    expect(await within(dialog).findByText('Enter the crew name.')).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('Add rotation: typed plant-format dates (40 px, calendar button; pages 43–63 C-2), each missing field said under it, Cancel then Add rotation', async () => {
    open('/setup/calendars?view=crews');
    await screen.findByText('No crew chosen');
    await waitFor(() => expect(screen.getByTestId('rotation-add')).not.toBeDisabled());
    fireEvent.click(screen.getByTestId('rotation-add'));
    const dialog = await screen.findByRole('dialog', { name: 'Add rotation' });
    expect(dialog).toHaveAccessibleDescription('Shift names from cycle day 1; “-” is a day off.');
    // owner 13 Dec 2026: no hint under the field, on hover instead
    expect(within(dialog).getByLabelText(/^Shift cycle/)).toHaveAttribute('title', 'Shift names separated by commas; “-” is a day off.');
    const anchor = within(dialog).getByLabelText(/^Cycle day 1/);
    expect(anchor).toHaveAttribute('type', 'text');
    expect(anchor).toHaveClass('h-8');
    expect(anchor).not.toHaveClass('h-9');
    expect(within(dialog).getAllByRole('button', { name: /calendar/i }).length).toBeGreaterThan(0);
    expect(footerLabels(dialog)).toEqual(['Cancel', 'Add rotation']);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add rotation' }));
    for (const text of ['Choose a crew.', 'Enter the shift cycle.', 'Enter cycle day 1.', 'Enter the date it applies from.']) expect(await within(dialog).findByText(text)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('new calendar version: effective dates are typed in the plant format at 40 px (page 52 C14); the preview is on Review', async () => {
    open('/planning/calendars/new');
    const from = await screen.findByLabelText(/^Effective from/);
    expect(from).toHaveAttribute('type', 'text');
    expect(from).toHaveClass('h-8');
    expect(from).not.toHaveClass('h-9');
    expect(screen.queryByTestId('preview-empty')).toBeNull();
  });

  it('rotation dialog: both empty dates open the calendar on the plant today', async () => {
    open('/setup/calendars?view=crews');
    await screen.findByText('No crew chosen');
    await waitFor(() => expect(screen.getByTestId('rotation-add')).not.toBeDisabled());
    fireEvent.click(screen.getByTestId('rotation-add'));
    const dialog = await screen.findByRole('dialog', { name: 'Add rotation' });
    for (const label of ['Cycle day 1', 'Effective from']) {
      fireEvent.click(within(dialog).getByRole('button', { name: `Open calendar for ${label}` }));
      expect(await screen.findByRole('grid', { name: 'March 2031' })).toBeInTheDocument();
      fireEvent.keyDown(screen.getByRole('grid', { name: 'March 2031' }), { key: 'Escape' });
      await waitFor(() => expect(screen.queryByRole('grid')).toBeNull());
    }
  });

  it('editor: Effective from opens on the plant today in the calendar zone; Effective to on the chosen from date', async () => {
    open('/planning/calendars/new');
    await screen.findByLabelText(/^Effective from/);
    fireEvent.click(screen.getByRole('button', { name: /^Open calendar for Effective from/ }));
    expect(await screen.findByRole('grid', { name: 'March 2031' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('grid', { name: 'March 2031' }), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('grid')).toBeNull());
    const from = screen.getByLabelText(/^Effective from/);
    fireEvent.change(from, { target: { value: '2030-05-20' } });
    fireEvent.blur(from);
    fireEvent.click(screen.getByRole('button', { name: /^Open calendar for Effective to/ }));
    await waitFor(() => expect(screen.getByRole('grid')).toHaveAccessibleName('May 2030'));
  });
});
