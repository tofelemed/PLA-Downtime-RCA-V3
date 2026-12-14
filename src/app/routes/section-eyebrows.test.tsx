import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { capabilitiesOf, type Capabilities } from '@/features/auth/capabilities';
import { ADMINISTRATION_ROUTES } from './administration';
import { INTEGRATION_ROUTES } from './integration';
import { PLANNING_ROUTES } from './production-planning';
import { RouteCapabilityGate } from './route-capability-gate';
import { withGateEyebrow, withMenuGates } from './route-gates';
import type { AppRoute } from './route-types';

let capabilities: Capabilities = capabilitiesOf([]);
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => capabilities }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));

const ROUTES = withMenuGates([...INTEGRATION_ROUTES, ...ADMINISTRATION_ROUTES, ...PLANNING_ROUTES]);
const eyebrowOf = (path: string) => ROUTES.find((route) => route.path === path)?.gateEyebrow;

/** Pages 43–63 C-1: a refusal carries its section's eyebrow — Configuration (43–55), Administration (56–63; Connectivity moved there, owner 14 Dec). */
describe('section eyebrows on the refusal pages', () => {
  it('every /master-data route without its own reads "Configuration"; work orders and their import read "Reliability"', () => {
    const masterData = ROUTES.filter((route) => route.path.startsWith('/master-data'));
    expect(masterData.length).toBeGreaterThan(20);
    const workOrders = ['/master-data/work-orders', '/master-data/work-orders/import'];
    for (const route of masterData.filter((entry) => !workOrders.includes(entry.path))) expect(route.gateEyebrow, route.path).toBe('Configuration');
    for (const path of workOrders) expect(eyebrowOf(path), path).toBe('Reliability');
  });

  it('the other Configuration routes: setup guide, organizations and plants, valuation, profiles and calendars', () => {
    const paths = [
      '/equipment-setup',
      '/equipment-setup/phase/:phaseKey',
      '/setup/plants',
      '/setup/plants/new',
      '/setup/plants/:plantId/edit',
      '/setup/plants/organizations/new',
      '/setup/plants/organizations/:organizationId/edit',
      '/finance',
      '/finance/policies/new',
      '/finance/policies/:policyId',
      '/finance/fx/:fxId',
      '/setup/profiles',
      '/setup/calendars',
      '/planning/profiles/new',
      '/planning/profiles/import',
      '/planning/profiles/:profileId',
      '/planning/profiles/:profileId/edit',
      '/planning/calendars/new',
      '/planning/calendars/:versionId',
      '/planning/calendars/:versionId/edit',
    ];
    for (const path of paths) expect(eyebrowOf(path), path).toBe('Configuration');
  });

  it('every Connectivity route reads "Administration"', () => {
    expect(INTEGRATION_ROUTES.length).toBeGreaterThan(5);
    for (const route of INTEGRATION_ROUTES) expect(route.gateEyebrow, route.path).toBe('Administration');
  });

  it('the Administration routes read "Administration"', () => {
    for (const path of ['/users', '/users/new', '/users/:userId', '/delegations', '/admin', '/admin/attributes/new', '/admin/attributes/:attributeId', '/audit', '/audit/:entryId', '/settings']) {
      expect(eyebrowOf(path), path).toBe('Administration');
    }
  });

  it('pages of other sections keep theirs: Plans read "Daily operations", Tasks "Reliability", the approvals none', () => {
    expect(eyebrowOf('/planning')).toBe('Daily operations');
    expect(eyebrowOf('/planning/plans/:planId')).toBe('Daily operations');
    for (const path of ['/tasks', '/tasks/new', '/tasks/:taskId']) expect(eyebrowOf(path), path).toBe('Reliability');
    expect(eyebrowOf('/approvals')).toBeUndefined();
  });

  it('a member without the master-data reach, refused at Assets, meets the eyebrow "Configuration" with no breadcrumb', () => {
    capabilities = capabilitiesOf([]);
    const entry = ROUTES.find((route) => route.path === '/master-data/assets');
    render(
      <MemoryRouter initialEntries={['/master-data/assets']}>
        <Routes>
          <Route path="/master-data/assets" element={<RouteCapabilityGate requires={entry?.requires} title={entry?.gateTitle} eyebrow={entry?.gateEyebrow}><p>Assets page</p></RouteCapabilityGate>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText('Assets page')).toBeNull();
    expect(screen.getByText('Configuration')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });
});

describe('withGateEyebrow', () => {
  const route = (path: string, gateEyebrow?: string): AppRoute => ({ path, element: null, gateEyebrow });

  it('fills the eyebrow under each path prefix, whole segments only, keeping a route’s own', () => {
    const routes = withGateEyebrow([route('/admin'), route('/admin/attributes/:id'), route('/administration'), route('/admin/x', 'Own')], 'Administration', ['/admin']);
    expect(routes.map((entry) => entry.gateEyebrow)).toEqual(['Administration', 'Administration', undefined, 'Own']);
  });
});
