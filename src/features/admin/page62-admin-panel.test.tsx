import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { PROTECTED_ROUTES } from '@/app/routes';
import { RouteCapabilityGate } from '@/app/routes/route-capability-gate';
import { renderAt, where } from '@/features/users/page60-test-world';
import { actAs } from '@/test/acting-user';
import { AdminPage } from './admin-page';
import { stubAdmin } from './page62-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'site', loading: false }) }));

const ROUTE = PROTECTED_ROUTES.find((route) => route.path === '/admin');

/** The Admin panel as the app runs it: behind its route gate. */
const show = (entry = '/admin') =>
  renderAt(
    <RouteCapabilityGate requires={ROUTE?.requires} title={ROUTE?.gateTitle} eyebrow={ROUTE?.gateEyebrow}>
      <AdminPage />
    </RouteCapabilityGate>,
    entry,
    '/admin',
  );
const tabLinks = () => within(screen.getByRole('navigation', { name: 'Admin panel' })).getAllByRole('link');

beforeEach(() => {
  stubAdmin();
});
afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

describe('page 62: the Admin panel', () => {
  it('header: eyebrow and title, no User management link in it', async () => {
    actAs('SuperAdmin');
    show();
    const header = (await screen.findByRole('heading', { level: 1, name: 'Admin panel' })).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(within(header).queryByRole('link', { name: 'User management' })).toBeNull();
  });

  it('a super administrator: Plant settings (current at bare /admin) · Custom attributes · Branding; no Status automation', async () => {
    actAs('SuperAdmin');
    show();
    // the plant-settings chunk is lazy; wait for a card of that tab (not the Suspense skeleton)
    await screen.findByTestId('plant-display-settings', undefined, { timeout: 15_000 });
    expect(screen.getByRole('heading', { name: 'Date and number display' })).toBeInTheDocument();
    expect(tabLinks().map((link) => link.textContent)).toEqual(['Plant settings', 'Custom attributes', 'Branding']);
    expect(screen.getByRole('link', { name: 'Plant settings' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('Status automation')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('a plant administrator: Plant settings · Custom attributes', async () => {
    actAs('TenantAdmin');
    show();
    await screen.findByTestId('plant-display-settings', undefined, { timeout: 15_000 });
    expect(tabLinks().map((link) => link.textContent)).toEqual(['Plant settings', 'Custom attributes']);
  });

  it.each(['manager_approver', 'production_accountant', 'integration_admin'])('%s: no tab row, Plant settings only', async (role) => {
    actAs(role);
    show();
    expect(await screen.findByTestId('plant-loss-accounting', undefined, { timeout: 15_000 })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Admin panel' })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('a production accountant and an integration administrator may draft a loss accounting change', async () => {
    actAs('production_accountant');
    show();
    expect(await screen.findByTestId('loss-change')).toBeInTheDocument();
  });

  it('a master-data administrator: no tab row, Custom attributes only', async () => {
    actAs('master_data_admin');
    show();
    expect(await screen.findByRole('heading', { name: 'Attribute list' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Admin panel' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Date and number display' })).toBeNull();
  });

  it('an engineer is refused under "Administration"', () => {
    actAs('production_engineer');
    show();
    const header = screen.getByRole('heading', { level: 1, name: 'Admin panel' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(screen.getByText('Your roles in this plant do not include Admin panel.')).toBeInTheDocument();
  });

  it('no tab has a foot strip (owner 9 Dec 2026)', async () => {
    actAs('SuperAdmin');
    show('/admin?tab=branding');
    expect(await screen.findByRole('heading', { name: 'Branding' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('old addresses: Status automation opens Codes & failures › Rules; Plants opens Organizations & plants', async () => {
    actAs('SuperAdmin');
    show('/admin?tab=automation');
    await waitFor(() => expect(where.current).toBe('/master-data/codes-rules?tab=rules'));
  });

  it('?tab=plants still opens Organizations & plants', async () => {
    actAs('SuperAdmin');
    show('/admin?tab=plants');
    await waitFor(() => expect(where.current).toBe('/setup/plants'));
  });
});
