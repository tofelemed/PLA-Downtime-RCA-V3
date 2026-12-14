import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';
import { tooWide, viewportMatcher } from '@/features/rca/pages/page18-test-render';

const selection = { tenant: { id: 'tenant-a', code: 'HDPE-TRAIN', name: 'HDPE plant', organizationId: 'o3' } };
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { PlantsPage } = await import('./plants-page');

const flags = { canAddPlants: true, canDelete: true, deleteBlockedReason: null, canEdit: true, rowVersion: 1 };
const ORGS = [
  { id: 'o1', code: 'ASPC', name: 'ASPC', ...flags },
  { id: 'o2', code: 'demo-org', name: 'Demo Org', ...flags },
  { id: 'o3', code: 'MPC-TRAIN', name: 'Marun', ...flags, canDelete: false, deleteBlockedReason: 'Has plants.' },
  { id: 'o4', code: 'partner-org', name: 'Partner Org', ...flags },
];
interface PlantRow { id: string; code: string; name: string; organizationName: string | null; timezone: string | null; weekStart: string; deleteBlockedReason?: string | null }
const plant = ({ deleteBlockedReason = null, ...row }: PlantRow) => ({
  ...row, description: null, organizationId: 'o1', calendarSystem: 'gregorian', digits: 'latin', canEdit: true, canDelete: deleteBlockedReason === null, deleteBlockedReason, timezoneEditable: true, rowVersion: 1,
});
const PLANTS = [
  plant({ id: 'p1', code: 'demo-plant-2', name: 'Demo Plant 2', organizationName: 'Demo Org', timezone: null, weekStart: 'monday' }),
  plant({ id: 'p2', code: 'HDPE1', name: 'HDPE', organizationName: 'ASPC', timezone: 'Asia/Tehran', weekStart: 'saturday' }),
  plant({ id: 'tenant-a', code: 'HDPE-TRAIN', name: 'HDPE plant', organizationName: 'Marun', timezone: 'Asia/Tehran', weekStart: 'saturday', deleteBlockedReason: 'Has units or users.' }),
  plant({ id: 'p4', code: 'orphan', name: 'Orphan plant', organizationName: null, timezone: 'UTC', weekStart: 'monday' }),
];
const SITE = { id: 's1', name: 'HDPE plant', timezone: 'Asia/Tehran', operationalDayStart: '06:00:00', isDefault: true, unitCount: 2 };

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/setup/plants']}>
        <PlantsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
const NORTH = { id: 's-north', name: 'North yard', timezone: 'Asia/Tehran', operationalDayStart: '06:00', isDefault: false, unitCount: 0 };
const rowOf = async (name: RegExp) => screen.findByRole('row', { name });
const flat = (element: Element) => element.textContent?.replace(/\u00a0/g, ' ') ?? '';

beforeEach(() => {
  actAs('SuperAdmin');
  stubV2Fetch((call) => {
    const path = call.url.pathname;
    if (path === '/api/v2/organizations') return jsonResponse(200, listPage(ORGS));
    if (path === '/api/v2/tenants') return jsonResponse(200, listPage(PLANTS));
    if (path === '/api/v2/sites') return jsonResponse(200, listPage([SITE, NORTH]));
    return undefined;
  });
});
afterEach(() => { vi.unstubAllGlobals(); actAs('SuperAdmin'); });

describe('page 44 organizations & plants', () => {
  it('header: the eyebrow "Configuration" and the title, no breadcrumb', async () => {
    show();
    const heading = await screen.findByRole('heading', { level: 1, name: 'Plant setup' });
    expect(heading.previousElementSibling).toHaveTextContent('Configuration');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(document.title.startsWith('Configuration · Plant setup')).toBe(true);
  });

  it('three framed cards in work order, no help, no count and no toggletips (owner 14 Dec 2026)', async () => {
    show();
    await rowOf(/HDPE-TRAIN/);
    await screen.findByTestId('sites-card');
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Organizations', 'Plants', 'Sites of HDPE plant']);
    expect(screen.queryByTestId('record-list-count')).toBeNull();
    expect(screen.queryByRole('button', { name: /^About / })).toBeNull();
  });

  it('plants table: only the important columns, one value per cell, the whole row opens the edit page', async () => {
    show();
    const row = await rowOf(/HDPE-TRAIN/);
    const plants = within(screen.getByTestId('plants-card')).getByRole('table');
    expect(within(plants).getAllByRole('columnheader').map((head) => head.textContent)).toEqual(['Plant', 'Code', 'Organization', 'Time zone', 'Actions']);
    expect(row).toHaveAttribute('tabindex', '0');
    expect(within(row).queryByRole('link', { name: /^Edit plant/ })).toBeNull();
  });

  it('codes in the monospace identifier style', async () => {
    show();
    expect(within(await rowOf(/HDPE-TRAIN/)).getByText('HDPE-TRAIN')).toHaveClass('font-mono');
    expect(within(await rowOf(/MPC-TRAIN/)).getByText('MPC-TRAIN')).toHaveClass('font-mono');
  });

  it('absence: "Not recorded" for a missing organization, "From its sites" for a missing time zone', async () => {
    show();
    expect(within(await rowOf(/Orphan plant/)).getByText('Not recorded')).toBeInTheDocument();
    expect(await within(await rowOf(/Demo Plant 2/)).findByText('From its sites')).toBeInTheDocument();
  });

  it('phone: each table stacks with every fact and action, nothing wider than the phone', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    const { container } = show();
    const row = await rowOf(/HDPE-TRAIN/);
    const plants = within(screen.getByTestId('plants-card')).getByRole('table');
    expect(within(plants).getAllByRole('columnheader')).toHaveLength(1);
    for (const text of ['HDPE plant', 'HDPE-TRAIN', 'Marun · Asia/Tehran']) expect(flat(row)).toContain(text);
    const marun = await rowOf(/MPC-TRAIN/);
    expect(marun).toHaveAttribute('tabindex', '0');
    expect(within(marun).getByRole('link', { name: 'Add plant to Marun' })).toBeInTheDocument();
    expect(within(marun).getByRole('button', { name: 'Delete organization Marun' })).toBeInTheDocument();
    const site = await within(await screen.findByTestId('sites-card')).findByRole('row', { name: /Default/ });
    expect(flat(site)).toContain('Day starts 06:00 · 2 units');
    expect(tooWide(container)).toEqual([]);
  });

  it('delete (UI review 44.1): a record that cannot be deleted keeps its trash, disabled and described by its reason; an empty one confirms', async () => {
    show();
    const busy = within(await rowOf(/HDPE-TRAIN/)).getByRole('button', { name: 'Delete plant HDPE plant' });
    expect(busy).toHaveAttribute('aria-disabled', 'true');
    expect(document.getElementById(busy.getAttribute('aria-describedby')!)).toHaveTextContent('Has units or users.');
    fireEvent.click(busy);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    const org = within(await rowOf(/MPC-TRAIN/)).getByRole('button', { name: 'Delete organization Marun' });
    expect(document.getElementById(org.getAttribute('aria-describedby')!)).toHaveTextContent('Has plants.');
    const empty = within(await rowOf(/HDPE1/)).getByRole('button', { name: 'Delete plant HDPE' });
    expect(empty).not.toHaveAttribute('aria-disabled');
    fireEvent.click(empty);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Delete plant HDPE?');
  });

  it('add plant (UI review 44.2): each row link names its organization and carries the add icon', async () => {
    show();
    await rowOf(/HDPE-TRAIN/);
    const row = within(screen.getByTestId('organizations-card')).getByRole('row', { name: /ASPC/ });
    const link = within(row).getByRole('link', { name: 'Add plant to ASPC' });
    expect(link).toHaveTextContent('Add plant');
    expect(link.querySelector('svg')).not.toBeNull();
    expect(link).toHaveAttribute('href', '/setup/plants/new?organizationId=o1');
  });

  it('roles: a plant administrator adds sites but no organizations or plants, and opens no edit page', async () => {
    actAs('TenantAdmin');
    show();
    const row = await rowOf(/HDPE-TRAIN/);
    expect(screen.queryByRole('link', { name: 'New organization' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'New plant' })).toBeNull();
    expect(row).not.toHaveAttribute('tabindex');
    expect(screen.getByRole('button', { name: 'Add site' })).toBeInTheDocument();
  });
});
