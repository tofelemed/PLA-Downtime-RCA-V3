import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { capabilitiesOf, type Capabilities } from '@/features/auth/capabilities';
import { NAVIGATION_ITEMS } from '@/features/auth/navigation-items';
import { RouteCapabilityGate } from './route-capability-gate';
import { ADMINISTRATION_ROUTES } from './administration';
import { INTEGRATION_ROUTES } from './integration';
import { PRODUCTION_ROUTES } from './production';
import { PLANNING_ROUTES } from './production-planning';
import { canReachPath, routeOfPath, withMenuGates } from './route-gates';

let capabilities: Capabilities = capabilitiesOf([]);
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => capabilities }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));

const route = (path: string) => ({ path, element: null });

describe('withMenuGates', () => {
  it('a route needs the capability of the menu item its path belongs to (longest match)', () => {
    const gated = withMenuGates([route('/finance/policies/:policyId'), route('/plans/:planId/periods/:periodId/*'), route('/connectivity/mappings/new'), route('/month-close'), route('/period-accounting')]);
    expect(gated.map((r) => [r.requires, r.gateTitle])).toEqual([
      // the Loss accounting & valuation entry (10 Dec 2026); the real Valuation routes name their own gate (canViewAnalysis)
      ['canReachLossValuation', 'Loss accounting & valuation'],
      ['canViewAnalysis', 'Period accounting'],
      ['canReachIntegration', 'Connectivity'],
      ['canViewAnalysis', 'Month close'],
      ['canViewAnalysis', 'Period accounting'],
    ]);
  });

  it('paths outside the menu stay open; an explicit requires is kept', () => {
    const [redirect, own] = withMenuGates([route('/production-plans'), { ...route('/admin'), requires: 'isSuperAdmin' as const }]);
    expect(redirect.requires).toBeUndefined();
    expect(own.requires).toBe('isSuperAdmin');
  });

  it('page 24 Ask A3: the knowledge base and every entry open to operators (the operations gate)', () => {
    const [list, entry] = withMenuGates([route('/rca-knowledge-base'), route('/rca-knowledge-base/:entryId')]);
    expect([list.requires, entry.requires]).toEqual(['canViewOperations', 'canViewOperations']);
    expect(entry.gateTitle).toBe('Knowledge base');
    expect(capabilitiesOf(['operator']).canViewOperations).toBe(true);
  });

  it('every menu item is reachable: its own route needs exactly the capability that lists it', () => {
    const gated = withMenuGates(NAVIGATION_ITEMS.map((item) => route(item.href)));
    expect(gated.map((r) => r.requires)).toEqual(NAVIGATION_ITEMS.map((item) => item.capability));
  });
});

describe('canReachPath (breadcrumb targets, QA_MASTERDATA L23)', () => {
  const routes = withMenuGates(INTEGRATION_ROUTES);
  it('a production accountant reaches Source priority but not the Connectivity console it sits under', () => {
    const accountant = capabilitiesOf(['production_accountant']);
    expect(canReachPath('/connectivity', accountant, routes)).toBe(false);
    expect(canReachPath('/connectivity/source-authority?unitId=u1', accountant, routes)).toBe(true);
    expect(canReachPath('/somewhere-else', accountant, routes)).toBe(true);
    expect(canReachPath('/connectivity#jobs', capabilitiesOf(['SuperAdmin']), routes)).toBe(true);
  });
  it('a static segment wins over a parameter', () => {
    expect(routeOfPath('/connectivity/connections/new', routes)?.path).toBe('/connectivity/connections/new');
  });
});

describe('Setup › Organizations & plants (owner 22 Oct 2026)', () => {
  it('its pages need the capability of the menu entry; the old Admin panel paths stay redirects', () => {
    const routes = withMenuGates(ADMINISTRATION_ROUTES);
    const gates = Object.fromEntries(routes.map((r) => [r.path, [r.requires, r.gateTitle]]));
    for (const path of ['/setup/plants', '/setup/plants/new', '/setup/plants/:plantId/edit', '/setup/plants/organizations/new', '/setup/plants/organizations/:organizationId/edit']) {
      expect(gates[path], path).toEqual(['canAdministerTenant', 'Organizations & plants']);
    }
    expect(routeOfPath('/setup/plants/organizations/new', routes)?.path).toBe('/setup/plants/organizations/new');
    expect(routeOfPath('/admin/plants/tenant-a/edit', routes)?.path).toBe('/admin/plants/*');
    expect(canReachPath('/setup/plants', capabilitiesOf(['TenantAdmin']), routes)).toBe(true);
    expect(canReachPath('/setup/plants', capabilitiesOf(['manager_approver']), routes)).toBe(false);
  });

  it('page 44 ruling 15: a manager refused at the list or a form meets the eyebrow "Configuration" with no breadcrumb', () => {
    const routes = withMenuGates(ADMINISTRATION_ROUTES);
    for (const path of ['/setup/plants', '/setup/plants/new', '/setup/plants/:plantId/edit', '/setup/plants/organizations/new', '/setup/plants/organizations/:organizationId/edit']) {
      expect(routes.find((candidate) => candidate.path === path)?.gateEyebrow, path).toBe('Configuration');
    }
    const entry = routes.find((candidate) => candidate.path === '/setup/plants');
    capabilities = capabilitiesOf(['manager_approver']);
    render(
      <MemoryRouter initialEntries={['/setup/plants']}>
        <Routes>
          <Route path="/setup/plants" element={<RouteCapabilityGate requires={entry?.requires} title={entry?.gateTitle} eyebrow={entry?.gateEyebrow}><p>List</p></RouteCapabilityGate>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText('List')).toBeNull();
    expect(screen.getByText('Configuration')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Organizations & plants' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });
});

describe('Admin panel routes (page 62, owner D24)', () => {
  it('the panel and the attribute pages open for every Admin panel reader; the attribute refusal is titled "Custom attribute"', () => {
    const gates = Object.fromEntries(withMenuGates(ADMINISTRATION_ROUTES).map((r) => [r.path, [r.requires, r.gateTitle]]));
    expect(gates['/admin']).toEqual(['canReachAdminPanel', 'Admin panel']);
    for (const path of ['/admin/attributes/new', '/admin/attributes/:attributeId']) expect(gates[path], path).toEqual(['canReachAdminPanel', 'Custom attribute']);
    expect(gates['/settings']?.[0]).toBe('canReachAdminPanel');
  });

  it('the moved Configuration pages keep the gates they had (10 Dec 2026)', () => {
    const gates = Object.fromEntries(withMenuGates(ADMINISTRATION_ROUTES).map((r) => [r.path, [r.requires, r.gateTitle]]));
    expect(gates['/setup/plant-settings']).toEqual(['canReachAdminPanel', 'Plant settings']);
    expect(gates['/setup/loss-accounting']).toEqual(['canReachAdminPanel', 'Loss accounting rules']);
    expect(gates['/setup/hierarchy']).toEqual(['canReachMasterData', 'Plant hierarchy']);
    expect(gates['/setup/plants']).toEqual(['canAdministerTenant', 'Organizations & plants']);
    expect(gates['/finance']).toEqual(['canViewAnalysis', 'Valuation']);
    expect(gates['/finance/policies/:policyId']).toEqual(['canViewAnalysis', 'Valuation']);
  });
});

describe('Integration routes (owner 18 Oct 2026: SuperAdmin only)', () => {
  it('every page is SuperAdmin-only except the maker-checker review page', () => {
    const gates = Object.fromEntries(withMenuGates(INTEGRATION_ROUTES).map((r) => [r.path, r.requires]));
    expect(gates['/connectivity']).toBe('canReachIntegration');
    expect(gates['/connectivity/connections/:connectionId']).toBe('canReachIntegration');
    expect(gates['/enhanced-historian']).toBe('canReachIntegration');
    expect(gates['/connectivity/source-authority']).toBe('canReviewSourcePriority');
  });

  it('an integration administrator gets the denied page; SuperAdmin and the production accountant (review page) get through', () => {
    const at = (path: string) =>
      render(
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/connectivity" element={<RouteCapabilityGate requires="canReachIntegration" title="Connectivity"><p>Console</p></RouteCapabilityGate>} />
            <Route path="/connectivity/source-authority" element={<RouteCapabilityGate requires="canReviewSourcePriority" title="Source priority"><p>Priority</p></RouteCapabilityGate>} />
          </Routes>
        </MemoryRouter>,
      );
    capabilities = capabilitiesOf(['integration_admin']);
    const first = at('/connectivity');
    expect(screen.queryByText('Console')).toBeNull();
    first.unmount();
    capabilities = capabilitiesOf(['SuperAdmin']);
    const second = at('/connectivity');
    expect(screen.getByText('Console')).toBeInTheDocument();
    second.unmount();
    capabilities = capabilitiesOf(['production_accountant']);
    at('/connectivity/source-authority');
    expect(screen.getByText('Priority')).toBeInTheDocument();
  });

  it('page 56: an operator at /connectivity gets the gate with the eyebrow "Integration", one heading "Connectivity", no breadcrumb', () => {
    capabilities = capabilitiesOf(['operator']);
    const entry = withMenuGates(INTEGRATION_ROUTES).find((r) => r.path === '/connectivity');
    render(
      <MemoryRouter initialEntries={['/connectivity']}>
        <Routes>
          <Route path="/connectivity" element={<RouteCapabilityGate requires={entry?.requires} title={entry?.gateTitle} back={entry?.gateBack} eyebrow={entry?.gateEyebrow}><p>Console</p></RouteCapabilityGate>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText('Console')).toBeNull();
    expect(screen.getByText('Integration')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Connectivity' })).toHaveLength(1);
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });

  it('8.1b: an old link to /connectivity/source-status lands on the console (source status rules were deleted)', () => {
    const entry = INTEGRATION_ROUTES.find((r) => r.path === '/connectivity/source-status');
    render(
      <MemoryRouter initialEntries={['/connectivity/source-status']}>
        <Routes>
          <Route path="/connectivity/source-status" element={entry?.element} />
          <Route path="/connectivity" element={<p>Console</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Console')).toBeInTheDocument();
  });

  it.each(['/connectivity/mappings/new', '/connectivity/mappings/:mappingId'])(
    '8.1d: an old link to %s lands on the console (source mappings were deleted)',
    (path) => {
      const entry = INTEGRATION_ROUTES.find((r) => r.path === path);
      const url = path.replace(':mappingId', '0b1d6f3e-2a4c-4e8f-9d7a-5c3b1e0f2a4d');
      render(
        <MemoryRouter initialEntries={[url]}>
          <Routes>
            <Route path={path} element={entry?.element} />
            <Route path="/connectivity" element={<p>Console</p>} />
          </Routes>
        </MemoryRouter>,
      );
      expect(screen.getByText('Console')).toBeInTheDocument();
    },
  );

  it('page 58: leila at /connectivity/source-authority gets the gate with the eyebrow "Integration", one heading "Source priority", no breadcrumb', () => {
    capabilities = capabilitiesOf(['production_engineer']);
    const entry = withMenuGates(INTEGRATION_ROUTES).find((r) => r.path === '/connectivity/source-authority');
    render(
      <MemoryRouter initialEntries={['/connectivity/source-authority']}>
        <Routes>
          <Route path="/connectivity/source-authority" element={<RouteCapabilityGate requires={entry?.requires} title={entry?.gateTitle} back={entry?.gateBack} eyebrow={entry?.gateEyebrow}><p>Priority</p></RouteCapabilityGate>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText('Priority')).toBeNull();
    expect(screen.getByText('Integration')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Source priority' })).toHaveLength(1);
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });

  it('page 59: farid at /enhanced-historian gets the gate with the eyebrow "Integration", one heading "Enhanced historian", no breadcrumb', () => {
    capabilities = capabilitiesOf(['reliability_engineer']);
    const entry = withMenuGates(INTEGRATION_ROUTES).find((r) => r.path === '/enhanced-historian');
    render(
      <MemoryRouter initialEntries={['/enhanced-historian']}>
        <Routes>
          <Route path="/enhanced-historian" element={<RouteCapabilityGate requires={entry?.requires} title={entry?.gateTitle} back={entry?.gateBack} eyebrow={entry?.gateEyebrow}><p>Historian</p></RouteCapabilityGate>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText('Historian')).toBeNull();
    expect(screen.getByText('Integration')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Enhanced historian' })).toHaveLength(1);
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });
});

describe('RouteCapabilityGate', () => {
  const at = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/finance" element={<RouteCapabilityGate requires="canViewAnalysis" title="Finance"><p>Finance page</p></RouteCapabilityGate>} />
          <Route path="/open" element={<RouteCapabilityGate><p>Open page</p></RouteCapabilityGate>} />
        </Routes>
      </MemoryRouter>,
    );

  it('a typed URL without the capability shows one denied page, not the page', () => {
    capabilities = capabilitiesOf(['operator']);
    at('/finance');
    expect(screen.queryByText('Finance page')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Finance' })).toBeInTheDocument();
    expect(screen.getByText(/do not include Finance/)).toBeInTheDocument();
  });

  it('a gate with a way onward offers one flat link (owner D16, UI review 7.9)', () => {
    capabilities = capabilitiesOf(['operator']);
    render(
      <MemoryRouter initialEntries={['/pla-analytics/valuation']}>
        <Routes>
          <Route path="/pla-analytics/valuation" element={<RouteCapabilityGate requires="canViewMoney" title="Loss valuation" back={{ to: '/pla-analytics', label: 'PLA overview' }}><p>Values</p></RouteCapabilityGate>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText(/do not include Loss valuation/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'PLA overview' });
    expect(link).toHaveAttribute('href', '/pla-analytics');
    expect(link.className).not.toMatch(/border/);
  });

  it('the money-gated Loss valuation route leads back to the PLA overview; the other PLA routes need none', () => {
    const pla = PRODUCTION_ROUTES.filter((entry) => entry.path.startsWith('/pla-analytics'));
    expect(pla.find((entry) => entry.path === '/pla-analytics/valuation')?.gateBack).toEqual({ to: '/pla-analytics', label: 'PLA overview' });
    expect(pla.filter((entry) => entry.gateBack)).toHaveLength(1);
  });

  it('UI review 9.17: on a plan link an operator gets the page header — eyebrow, one "Period accounting", no breadcrumb — full width, with a way onward', () => {
    capabilities = capabilitiesOf(['operator']);
    const gated = withMenuGates(PLANNING_ROUTES);
    for (const path of ['/period-accounting', '/plans/:planId']) {
      const entry = gated.find((candidate) => candidate.path === path);
      expect(entry, path).toMatchObject({ requires: 'canViewAnalysis', gateTitle: 'Period accounting', gateEyebrow: 'Production loss analysis', gateBack: { to: '/pla-analytics', label: 'PLA overview' } });
    }
    const plan = gated.find((candidate) => candidate.path === '/plans/:planId');
    render(
      <MemoryRouter initialEntries={['/plans/p1']}>
        <Routes>
          <Route path="/plans/:planId" element={<RouteCapabilityGate requires={plan?.requires} title={plan?.gateTitle} back={plan?.gateBack} eyebrow={plan?.gateEyebrow}><p>Plan</p></RouteCapabilityGate>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.getByText('Production loss analysis')).toBeInTheDocument();
    expect(screen.getAllByText('Period accounting')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Period accounting' }).closest('.max-w-screen-2xl')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'PLA overview' })).toHaveAttribute('href', '/pla-analytics');
    // in the full-width page the way onward starts at the panel's edge, not centred under it (batch B2 check)
    expect(screen.getByRole('link', { name: 'PLA overview' }).closest('p')).not.toHaveClass('text-center');
  });

  it('page 10: the period page gate has the page header — eyebrow, "Production period", no breadcrumb — and who may enter is unchanged', () => {
    const entry = withMenuGates(PLANNING_ROUTES).find((candidate) => candidate.path === '/plans/:planId/periods/:periodId/*');
    expect(entry).toMatchObject({ requires: 'canReachPeriodQuality', gateTitle: 'Production period', gateEyebrow: 'Production loss analysis' });
    // the gate refuses only users without the analysis screens, so there is no way on to an analysis page
    expect(entry?.gateBack).toBeUndefined();
    capabilities = capabilitiesOf([]);
    render(
      <MemoryRouter initialEntries={['/plans/p1/periods/x']}>
        <Routes>
          <Route path="/plans/:planId/periods/:periodId/*" element={<RouteCapabilityGate requires={entry?.requires} title={entry?.gateTitle} back={entry?.gateBack} eyebrow={entry?.gateEyebrow}><p>Period</p></RouteCapabilityGate>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.getByText('Production loss analysis')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Production period' })).toBeInTheDocument();
    expect(screen.queryByText('Period')).toBeNull();
    capabilities = capabilitiesOf(['operator']);
    expect(capabilities.canReachPeriodQuality).toBe(true);
  });

  it('pages 11 and 12: each form has the period page gate with its own page header, so an operator reaches the form’s own refusal or the form', () => {
    const routes = withMenuGates(PLANNING_ROUTES);
    const adjustment = routes.find((candidate) => candidate.path === '/plans/:planId/periods/:periodId/adjustments/new');
    const disposition = routes.find((candidate) => candidate.path === '/plans/:planId/periods/:periodId/dispositions/new');
    expect(adjustment).toMatchObject({ requires: 'canReachPeriodQuality', gateTitle: 'Propose an actuals adjustment', gateEyebrow: 'Production loss analysis' });
    expect(disposition).toMatchObject({ requires: 'canReachPeriodQuality', gateTitle: 'Record a product disposition', gateEyebrow: 'Production loss analysis' });
    // an operator passes both gates: page 11 then says who proposes adjustments; page 12 opens the form (operators record)
    expect(capabilitiesOf(['operator']).canReachPeriodQuality).toBe(true);
  });

  it('page 26: a member without the master-data reach at Work-order operations gets the page header — eyebrow, one title, no breadcrumb — and the gate is unchanged', () => {
    const entry = withMenuGates(ADMINISTRATION_ROUTES).find((candidate) => candidate.path === '/master-data/work-orders');
    expect(entry).toMatchObject({ requires: 'canReachMasterData', gateTitle: 'Work-order operations', gateEyebrow: 'Asset reliability' });
    // an operator passes this gate (operators write the standby log) and meets the page's own refusal, also with the eyebrow
    expect(capabilitiesOf(['operator']).canReachMasterData).toBe(true);
    capabilities = capabilitiesOf([]);
    render(
      <MemoryRouter initialEntries={['/master-data/work-orders']}>
        <Routes>
          <Route path="/master-data/work-orders" element={<RouteCapabilityGate requires={entry?.requires} title={entry?.gateTitle} back={entry?.gateBack} eyebrow={entry?.gateEyebrow}><p>Operations</p></RouteCapabilityGate>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.getByText('Asset reliability')).toBeInTheDocument();
    expect(screen.getAllByText('Work-order operations')).toHaveLength(1);
    expect(screen.getByText('Your roles in this plant do not include Work-order operations.')).toBeInTheDocument();
    expect(screen.queryByText('Operations')).toBeNull();
  });

  it('page 33: the Plans list, the plan page and the plan forms are gated with the Daily operations eyebrow above "Plans"', () => {
    const routes = withMenuGates(PLANNING_ROUTES);
    for (const path of ['/planning', '/planning/plans/new', '/planning/plans/:planId', '/planning/plans/:planId/versions/new', '/planning/plans/:planId/versions/:version/edit']) {
      expect(routes.find((candidate) => candidate.path === path), path).toMatchObject({ requires: 'canViewAnalysis', gateTitle: 'Plans', gateEyebrow: 'Daily operations' });
    }
    const entry = routes.find((candidate) => candidate.path === '/planning');
    capabilities = capabilitiesOf(['operator']);
    render(
      <MemoryRouter initialEntries={['/planning']}>
        <Routes>
          <Route path="/planning" element={<RouteCapabilityGate requires={entry?.requires} title={entry?.gateTitle} back={entry?.gateBack} eyebrow={entry?.gateEyebrow}><p>List</p></RouteCapabilityGate>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Daily operations')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Plans' })).toBeInTheDocument();
    expect(screen.queryByText('List')).toBeNull();
  });

  it('a gate without an eyebrow keeps its default header and width', () => {
    capabilities = capabilitiesOf(['operator']);
    at('/finance');
    expect(screen.getByRole('heading', { level: 1, name: 'Finance' }).closest('.max-w-6xl')).not.toBeNull();
  });

  it('with the capability (or with none required) the page renders', () => {
    capabilities = capabilitiesOf(['production_engineer']);
    const { unmount } = at('/finance');
    expect(screen.getByText('Finance page')).toBeInTheDocument();
    unmount();
    capabilities = capabilitiesOf([]);
    at('/open');
    expect(screen.getByText('Open page')).toBeInTheDocument();
  });
});

describe('page 43: /master-data and the setup guide', () => {
  function Location() {
    const location = useLocation();
    return <output data-testid="location">{location.pathname}{location.search}{location.hash}</output>;
  }
  const elementOf = (path: string) => ADMINISTRATION_ROUTES.find((entry) => entry.path === path)?.element;

  it('Ask 43.1: /master-data redirects to the guide, keeping the unit and the hash; /master-data/setup is unchanged', () => {
    for (const path of ['/master-data', '/master-data/setup']) {
      const { unmount } = render(
        <MemoryRouter initialEntries={[`${path}?unitId=u1#rules`]}>
          <Location />
          <Routes>
            <Route path={path} element={elementOf(path)} />
            <Route path="/equipment-setup" element={<p>Guide</p>} />
          </Routes>
        </MemoryRouter>,
      );
      expect(screen.getByText('Guide')).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent('/equipment-setup?unitId=u1#rules');
      unmount();
    }
  });

  it('ruling 18: the guide refused to an operator shows the eyebrow "Configuration" above its title', () => {
    const entry = withMenuGates(ADMINISTRATION_ROUTES).find((candidate) => candidate.path === '/equipment-setup');
    expect(entry).toMatchObject({ requires: 'canReachSetupGuide', gateTitle: 'Equipment setup guide', gateEyebrow: 'Configuration' });
    capabilities = capabilitiesOf(['operator']);
    render(
      <MemoryRouter initialEntries={['/equipment-setup']}>
        <Routes>
          <Route path="/equipment-setup" element={<RouteCapabilityGate requires={entry?.requires} title={entry?.gateTitle} eyebrow={entry?.gateEyebrow}><p>Guide</p></RouteCapabilityGate>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText('Guide')).toBeNull();
    expect(screen.getByText('Configuration')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Equipment setup guide' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });
});
