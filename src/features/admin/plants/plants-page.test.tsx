import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

const selection = { tenant: { id: 'tenant-a', code: 'P1', name: 'Own plant', organizationId: 'o1' } };
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { PlantsPage } = await import('./plants-page');
const { PlantNewPage, PlantEditPage } = await import('./hierarchy-form-page');

const ORG = { id: 'o1', code: 'OWN', name: 'Own organization', canAddPlants: true, canDelete: true, canEdit: true, rowVersion: 1 };
const PLANT = {
  id: 'tenant-a', code: 'P1', name: 'Own plant', description: null, organizationId: 'o1', organizationName: 'Own organization', timezone: 'Asia/Tehran',
  calendarSystem: 'gregorian', weekStart: 'saturday', digits: 'latn', canEdit: true, canDelete: true, timezoneEditable: true, rowVersion: 2,
};
const SITE = { id: 's-main', name: 'Main site', timezone: 'Asia/Tehran', operationalDayStart: '06:00', isDefault: true, unitCount: 3 };

const NORTH = { id: 's-north', name: 'North yard', timezone: 'Asia/Tehran', operationalDayStart: '06:00', isDefault: false, unitCount: 0 };
/** Two sites: a plant with one hides the Site level (owner 11 Dec 2026). */
const world = { sites: [SITE, NORTH] };

const show = (path: string, route: string, node: JSX.Element) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route} element={node} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

// Organizations & plants cleanup (25 Oct 2026)
describe('Organizations & plants', () => {
  beforeEach(() => {
    // the weekend checkboxes (Radix) measure themselves
    vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
    actAs('SuperAdmin');
    world.sites = [SITE, NORTH];
    stubV2Fetch((call) => {
      const path = call.url.pathname;
      if (path === '/api/v2/organizations') return jsonResponse(200, listPage([ORG]));
      if (path === '/api/v2/tenants') return jsonResponse(200, listPage([PLANT]));
      if (path === '/api/v2/tenants/tenant-a') return jsonResponse(200, PLANT);
      if (path === '/api/v2/sites') return jsonResponse(200, listPage(world.sites));
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const page = () => show('/setup/plants', '/setup/plants', <PlantsPage />);

  // owner 14 Dec 2026: framed cards without help, stacked full width; each card's add action at the right end of its head
  it('has no header or card descriptions: three framed cards without help, New organization / New plant / Add site in their cards', async () => {
    page();
    await screen.findByRole('row', { name: /Main site/ });
    expect(screen.queryByText(/Companies, the plants they own/)).toBeNull();
    expect(screen.queryByText('Companies that own plants.')).toBeNull();
    expect(screen.queryByText(/Plants you administer/)).toBeNull();
    expect(screen.queryByText(/Units are placed on a site/)).toBeNull();
    for (const id of ['organizations-card', 'plants-card', 'sites-card']) {
      expect(screen.getByTestId(id)).toHaveClass('rounded-xl', 'border', 'bg-card', 'p-4');
    }
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(screen.queryByTestId('record-list-count')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Plant setup' })).toBeTruthy();
    const header = screen.getByRole('heading', { level: 1, name: 'Plant setup' }).closest('header')!;
    expect(within(header).queryByRole('link', { name: /^New / })).toBeNull();
    expect(within(screen.getByTestId('organizations-card')).getByRole('link', { name: 'New organization' })).toHaveAttribute('href', '/setup/plants/organizations/new');
    expect(within(screen.getByTestId('plants-card')).getByRole('link', { name: 'New plant' })).toHaveAttribute('href', '/setup/plants/new');
    expect(within(screen.getByTestId('sites-card')).getByRole('button', { name: 'Add site' })).toBeTruthy();
    expect(screen.getByTestId('organizations-card').parentElement).not.toHaveClass('grid');
    expect(within(screen.getByRole('row', { name: /Main site/ })).getByText('Default')).toHaveClass('whitespace-nowrap');
  });

  it('a plant with one site shows no sites and no "Add site" (owner 11 Dec 2026)', async () => {
    world.sites = [SITE];
    page();
    await screen.findByRole('row', { name: /Own plant/ });
    await waitFor(() => expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Organizations', 'Plants']));
    expect(screen.queryByTestId('sites-card')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add site' })).toBeNull();
    expect(screen.queryByRole('row', { name: /Main site/ })).toBeNull();
  });

  it('Delete plant opens its 420 px confirmation, which Cancel closes', async () => {
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete plant Own plant' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete plant Own plant?' });
    expect(dialog).toHaveClass('max-w-[480px]');
    expect(within(dialog).getByText(/Only an empty plant/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('Delete organization opens its confirmation', async () => {
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete organization Own organization' }));
    expect(await screen.findByRole('alertdialog', { name: 'Delete organization Own organization?' })).toBeTruthy();
  });

  // the shared dialog shell, no description line (owner 14 Dec 2026); no day start field (Task 1.5)
  it('Add site dialog: no description line, focus in Name, 40 px, Esc closes', async () => {
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Add site' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add site to Own plant' });
    expect(within(dialog).queryByText(/Sites use the plant’s time zone and production day/)).toBeNull();
    expect(within(dialog).queryByRole('button', { name: /^About / })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByLabelText(/^Name/)));
    expect(within(dialog).getByRole('form', { name: 'Add site' })).not.toHaveClass('[&_input]:h-9');
    expect(within(dialog).queryByLabelText(/^Day start/)).toBeNull();
    // Task 1.4 (T13): the plant's zone is shown read-only, never typed
    expect(within(dialog).getByRole('group', { name: 'Time zone' })).toBeTruthy();
    expect(within(dialog).queryByRole('textbox', { name: /^Time zone/ })).toBeNull();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('Rename site dialog: the whole row opens it, name only, focus in Name', async () => {
    page();
    fireEvent.click(await screen.findByRole('row', { name: /Rename site Main site/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Rename Main site' });
    expect(within(dialog).queryByText(/only the name changes/)).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByLabelText(/^Name/)));
    expect(within(dialog).queryByLabelText(/^Time zone/)).toBeNull();
  });

  it('New plant page has no description; its parent Plant setup is a link', async () => {
    show('/setup/plants/new', '/setup/plants/new', <PlantNewPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'New plant' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Plant setup' })).toHaveAttribute('href', '/setup/plants');
    expect(screen.queryByText('A plant is a site with its own users, units and data.')).toBeNull();
  });

  it('Edit plant: the kind is a badge on the title line; no footer note about Plant & equipment', async () => {
    show('/setup/plants/tenant-a/edit', '/setup/plants/:plantId/edit', <PlantEditPage />);
    const title = await screen.findByRole('heading', { level: 1, name: 'Edit Own plant' });
    expect(title.parentElement).toHaveTextContent('Plant');
    expect(screen.queryByText(/they act on the selected plant/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeTruthy();
  });
});
