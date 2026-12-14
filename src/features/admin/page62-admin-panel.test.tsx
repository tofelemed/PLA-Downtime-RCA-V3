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

  it('a super administrator: Custom attributes (current at bare /admin) · Branding; no Plant settings, no Status automation', async () => {
    actAs('SuperAdmin');
    show();
    await screen.findByRole('heading', { name: 'Attribute list' });
    expect(tabLinks().map((link) => link.textContent)).toEqual(['Custom attributes', 'Branding']);
    // owner 14 Dec 2026: the tabs sit top right in the page header
    expect(screen.getByRole('navigation', { name: 'Admin panel' }).closest('header')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Custom attributes' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('Status automation')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('a plant administrator: Custom attributes only, no tab row', async () => {
    actAs('TenantAdmin');
    show();
    await screen.findByRole('heading', { name: 'Attribute list' });
    expect(screen.queryByRole('navigation', { name: 'Admin panel' })).toBeNull();
  });

  it.each(['manager_approver', 'production_accountant', 'integration_admin'])('%s (a reader of the old Plant settings tab only) is sent to Plant settings', async (role) => {
    actAs(role);
    show();
    await waitFor(() => expect(where.current).toBe('/setup/plant-settings'));
  });

  it('old Plant settings addresses (10 Dec 2026): ?tab=settings opens Plant settings; its loss accounting, cadence and plant-rule anchors open Loss accounting rules', async () => {
    actAs('SuperAdmin');
    const cases: Array<[string, string]> = [
      ['/admin?tab=settings', '/setup/plant-settings'],
      // the probe reads the path and search; the anchor travels along (plant-settings-target.test.ts)
      ['/admin?tab=settings#loss-accounting', '/setup/loss-accounting'],
      ['/admin?tab=settings#pla-cadence', '/setup/loss-accounting'],
      ['/admin?tab=settings#plant-rule-coverage_gate', '/setup/loss-accounting'],
    ];
    for (const [entry, target] of cases) {
      const { unmount } = show(entry);
      await waitFor(() => expect(where.current).toBe(target));
      unmount();
    }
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

  it('no tab has a foot strip (owner 9 Dec 2026); Branding puts Reset to defaults in the header, before the tabs', async () => {
    actAs('SuperAdmin');
    show('/admin?tab=branding');
    expect(await screen.findByRole('heading', { name: 'Logo frame' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
    const header = screen.getByRole('heading', { level: 1, name: 'Admin panel' }).closest('header') as HTMLElement;
    expect(await within(header).findByRole('button', { name: 'Reset to defaults' })).toBeInTheDocument();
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
