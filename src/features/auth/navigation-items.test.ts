import { describe, expect, it } from 'vitest';
import { capabilitiesOf } from './capabilities';
import { effectiveRoles, type RoleSubject } from './effective-roles';
import { activeNavItem, entryHref, groupNavigationItems, isNavItemActive, NAV_SECTIONS, NAVIGATION_ITEMS, visibleNavigationItems } from './navigation-items';

/**
 * The menu of each legacy demo user in its home plant (one legacy-role list per item): the menu
 * Navigation.tsx listed before capabilities, except where an item now follows its page gate or the
 * server's read roles (Admin Panel, Enhanced Historian, Audit Logs; APPLICATION_LOGIC_GUIDE Â§23).
 */
const ALL = ['SuperAdmin', 'OrgAdmin', 'TenantAdmin', 'Manager', 'Analyst', 'Engineer', 'Operator'];
const NOT_OPERATOR = ['SuperAdmin', 'OrgAdmin', 'TenantAdmin', 'Manager', 'Analyst', 'Engineer'];
const ADMINS = ['SuperAdmin', 'OrgAdmin', 'TenantAdmin'];
const PREVIOUS_MENU: Record<string, string[]> = {
  // Overview
  Dashboard: ALL,
  // page 40 (3e729c3a): operators read the Shift handover report
  Reports: ALL,
  // QA re-test 19 Oct (W-OP): roles that decide an inbox kind (operators decide duplicate-stop merges)
  'Pending approvals': ALL,
  // Production
  'Event Hub': ALL,
  // owner 21 Oct 2026: plans stay here; profiles and calendars moved to Setup
  Plans: NOT_OPERATOR,
  // EXPERT_REVIEW Area 3: my reconciliation queue (period writers, R-C) and month close (analysis roles, R-B)
  // Marun E2E: operators own RCA actions and tasks, so they reach My work and RCA analysis
  'My work': ALL,
  'Month close': NOT_OPERATOR,
  // SME E4 uncertainty budgets: read by every analysis role
  'Measurement uncertainty': NOT_OPERATOR,
  // PLA, then Downtime (owner 22 Oct 2026). Focused analysis pages use the same read capability as the original two pages.
  'Production loss analysis': ALL,
  // e439748e (27 Oct 2026): the accounting statement is a PLA page of its own, read like the overview
  'Accounting statement': ALL,
  'Loss breakdown': ALL,
  'PLA trends': ALL,
  OEE: ALL,
  'Reconciliation & data quality': ALL,
  // owner 19 Oct 2026 (QA audit): no money for operators (canViewMoney)
  'Loss valuation': NOT_OPERATOR,
  // item 1.2: approved rate kinds side by side (quantities only, no money)
  'Capacity gap': ALL,
  // UX audit B-5: the period grid, gated like Plans, Profiles & Calendars
  'Period accounting': NOT_OPERATOR,
  // Downtime analysis
  'Downtime analysis': ALL,
  'Stops & timeline': ALL,
  'Causes & Pareto': ALL,
  'Trends & comparisons': ALL,
  'Reliability (MTBF/MTTR)': ALL,
  // Reliability
  'RCA analysis': ALL,
  'Bad actors': NOT_OPERATOR,
  // item 1.1: recurring-cause ranking, gated like Bad actors
  'Recurring causes': NOT_OPERATOR,
  // item 2.1: loss → cause → action → outcome, gated like Recurring causes
  'Cause portfolio': NOT_OPERATOR,
  // page 24 Ask A3 (owner D20, 13 Nov 2026): operators read the lessons their event page links to
  'Knowledge base': ALL,
  // from master data (21 Oct 2026): master-data administrators and work-order writers (Manager)
  'Work-order operations': [...ADMINS, 'Manager'],
  Tasks: ALL,
  // Setup (owner 21 Oct 2026), in the order of the setup guide's phases; each entry is listed for whoever may
  // open one of its pages (Manager = profile and stop-policy writer; Operator = standby log writer)
  // QA re-test 19 Oct (L16): the guide is a configuration journey, not for operations-only roles
  'Equipment setup guide': NOT_OPERATOR,
  // owner 10 Dec 2026: Organizations & plants (administrators), Plant settings (Manager = loss accounting approver) and
  // Plant hierarchy (Manager = manager approver) as one entry
  'Plant setup': [...ADMINS, 'Manager'],
  // page 48 Ask 48.3: period writers (Analyst / Engineer = production_engineer) open Plant flow
  'Plant & equipment': [...ADMINS, 'Manager', 'Analyst', 'Engineer'],
  'Codes & failures': ALL,
  // page 51 Ask 51.2 (owner D24): every analysis role reads Production rules, read-only
  'Production rules': ALL,
  // owner 10 Dec 2026: Calendars & crews and Profiles & rates as one entry
  'Shifts & rates': NOT_OPERATOR,
  // owner 10 Dec 2026: Loss accounting rules and Valuation as one entry
  'Loss accounting & valuation': NOT_OPERATOR,
  // page 54 Ask 54.1: master-data administrators and RCA writers (Manager writes RCA)
  'RCA library': [...ADMINS, 'Manager'],
  // Integration: owner 18 Oct 2026, SuperAdmin only (approvers reach their review page from the inbox)
  Connectivity: ['SuperAdmin'],
  // owner 10 Dec 2026: moved from Production rules, with that entry's access
  'Unit state': ALL,
  'Source priority': ['SuperAdmin'],
  'Enhanced historian': ['SuperAdmin'],
  // QA re-test 19 Oct: administrators; approval-role holders (Manager = manager_approver) record their own
  // delegations under "Approval delegations" (SME R1 / R6)
  'User management': ADMINS,
  'Approval delegations': ['Manager'],
  // owner 10 Dec 2026: custom attributes and branding only; Plant settings moved to Plant setup
  'Admin panel': ADMINS,
  'Audit log': ['SuperAdmin', 'OrgAdmin', 'TenantAdmin', 'Manager'],
};

const HOME = 'plant-demo';
const legacyUser = (role: string): RoleSubject => ({ role, tenantId: HOME, homeTenantId: HOME, organizationId: 'org-demo', scopes: [] });

const menuFor = (user: RoleSubject, tenantId: string | null = HOME) =>
  visibleNavigationItems(capabilitiesOf(effectiveRoles(user, { tenantId }))).map((item) => item.name);

describe('navigation items by capability', () => {
  it('every item is still listed, in section order', () => {
    expect(NAVIGATION_ITEMS.map((item) => item.name)).toEqual(Object.keys(PREVIOUS_MENU));
  });

  it.each(ALL)('a legacy %s user in its home plant sees the same menu as before', (role) => {
    const expected = Object.entries(PREVIOUS_MENU).filter(([, roles]) => roles.includes(role)).map(([name]) => name);
    expect(menuFor(legacyUser(role))).toEqual(expected);
  });

  it('the same menu with a session stored before the server sent scopes', () => {
    const manager: RoleSubject = { role: 'Manager', tenantId: HOME };
    expect(menuFor(manager)).toEqual(menuFor(legacyUser('Manager')));
    expect(menuFor(manager, null)).toEqual(menuFor(legacyUser('Manager')));
  });

  it('Codes & failures and Loss accounting & valuation are v2 only: listed by capability alone', () => {
    const names = visibleNavigationItems(capabilitiesOf(['SuperAdmin'])).map((item) => item.name);
    expect(names).toContain('Codes & failures');
    expect(names).not.toContain('Codes & Rules');
    expect(names).toContain('Loss accounting & valuation');
    expect(names).toContain('Dashboard');
  });

  it('a master_data_admin (legacy Analyst) gains the setup pages it administers', () => {
    const charlotte: RoleSubject = { ...legacyUser('Analyst'), scopes: [{ tenantId: HOME, role: 'production_engineer' }, { tenantId: HOME, role: 'master_data_admin' }] };
    const gained = menuFor(charlotte).filter((name) => !menuFor(legacyUser('Analyst')).includes(name));
    // page 48 Ask 48.3: the production engineer already reaches Plant & equipment (Plant flow, buffer levels);
    // page 51 Ask 51.2: an analysis role already reads Production rules, so only the pages it administers are gained;
    // page 62 Ask 62.5 (owner D24): the Admin panel's Custom attributes tab too; Plant setup for the Plant hierarchy
    expect(gained).toEqual(['Work-order operations', 'Plant setup', 'RCA library', 'Admin panel']);
  });

  it('an integration_admin (legacy Engineer) gains no Integration item: Connectivity, Source priority and Enhanced historian are SuperAdmin-only (owner 18 Oct 2026)', () => {
    const elena: RoleSubject = { ...legacyUser('Engineer'), scopes: [{ tenantId: HOME, role: 'production_engineer' }, { tenantId: HOME, role: 'integration_admin' }] };
    // no Integration item; it writes unit-state mappings and work orders, so those Setup / Reliability pages
    // (21 Oct 2026)
    const gained = menuFor(elena).filter((name) => !menuFor(legacyUser('Engineer')).includes(name));
    // page 51 Ask 51.2: the production engineer already reads Production rules;
    // page 62 Ask 62.1 (owner D24): a loss accounting drafter reaches Plant settings (Plant setup since 10 Dec 2026);
    // it writes unit-state mappings; the production engineer already lists Unit state
    expect(gained).toEqual(['Work-order operations', 'Plant setup']);
  });

  it('the Integration section lists Unit state for every analysis role, its other entries for SuperAdmin only; production accounting reaches Source Priority by route only', () => {
    const integration = (roles: string[]) =>
      groupNavigationItems(visibleNavigationItems(capabilitiesOf(roles))).find((group) => group.section.key === 'integration')?.items.map((item) => item.name) ?? [];
    expect(integration(['SuperAdmin'])).toEqual(['Connectivity', 'Unit state', 'Source priority', 'Enhanced historian']);
    for (const roles of [['OrgAdmin'], ['TenantAdmin'], ['integration_admin'], ['production_accountant'], ['manager_approver'], ['viewer']]) {
      expect([roles.join(), integration(roles)]).toEqual([roles.join(), ['Unit state']]);
    }
    const accountant = capabilitiesOf(['production_accountant']);
    expect([accountant.canReachIntegration, accountant.canReviewSourcePriority]).toEqual([false, true]);
    const admin = capabilitiesOf(['integration_admin']);
    expect([admin.canReachIntegration, admin.canReviewSourcePriority]).toEqual([false, false]);
  });

  it('each setup page group is listed for whoever may open one of its pages (21 Oct 2026)', () => {
    const roleSets = [['master_data_admin'], ['manager_approver'], ['reliability_engineer'], ['operator'], ['viewer']];
    const listed = (name: string) => roleSets.map((roles) => visibleNavigationItems(capabilitiesOf(roles)).some((item) => item.name === name));
    // page 51 Ask 51.2: every analysis role reads Production rules (the viewer too)
    expect(listed('Production rules')).toEqual([true, true, true, true, true]);
    expect(listed('Work-order operations')).toEqual([true, true, true, false, false]);
    // page 54 Ask 54.1: RCA writers (manager approvers, reliability engineers) open the RCA library
    expect(listed('RCA library')).toEqual([true, true, true, false, false]);
    expect(listed('Codes & failures')).toEqual([true, true, true, true, true]);
    for (const roles of roleSets) {
      const c = capabilitiesOf(roles);
      expect(c.canReachMasterData, roles.join()).toBe(c.canViewAnalysis || c.canManageMasterData || c.canWriteOeePolicy || c.canWriteStandby || c.canWriteWorkOrders || c.canWriteStateMappings);
    }
  });

  it.each([
    ['Equipment setup guide', 'canReachSetupGuide'],
    ['Pending approvals', 'canReachApprovals'],
    ['User management', 'canUseUserManagement'],
    ['Approval delegations', 'canReachDelegationsOnly'],
    ['Enhanced historian', 'canReachIntegration'],
    ['Admin panel', 'canReachAdminTabs'],
    ['Plant setup', 'canReachPlantSetup'],
    ['Loss accounting & valuation', 'canReachLossValuation'],
    ['Audit log', 'canViewAuditLogs'],
  ] as const)('%s is listed exactly when its page gate (%s) admits the user', (name, gate) => {
    const roleSets = [
      ...ALL.map((role) => effectiveRoles(legacyUser(role), { tenantId: HOME })),
      ['Engineer', 'production_engineer', 'integration_admin'],
      ['Analyst', 'production_engineer', 'master_data_admin'],
      ['Engineer', 'production_engineer', 'reliability_engineer'],
      ['viewer'],
    ];
    for (const roles of roleSets) {
      const capabilities = capabilitiesOf(roles);
      const listed = visibleNavigationItems(capabilities).some((item) => item.name === name);
      expect(listed, roles.join('+')).toBe(capabilities[gate]);
    }
  });

  it('a reliability engineer sees neither the historian (Integration is SuperAdmin-only) nor the audit trail (server: FORBIDDEN_ROLE)', () => {
    const amara: RoleSubject = { ...legacyUser('Engineer'), scopes: [{ tenantId: HOME, role: 'reliability_engineer' }] };
    expect(menuFor(amara)).not.toContain('Audit log');
    expect(menuFor(amara)).not.toContain('Enhanced historian');
    // standby log and CMMS work orders
    expect(menuFor(amara)).toContain('Production rules');
    expect(menuFor(amara)).toContain('Work-order operations');
  });

  it('a viewer in another plant sees the read screens only', () => {
    const grace: RoleSubject = {
      role: 'Operator',
      tenantId: 'plant-demo-2',
      homeTenantId: 'plant-demo-2',
      organizationId: 'org-demo',
      scopes: [{ tenantId: 'plant-demo-2', role: 'operator' }, { tenantId: HOME, role: 'viewer' }],
    };
    // a viewer decides no approval (QA re-test 19 Oct, W-OP) and records no buffer level (page 48 Ask 48.3: Plant & equipment)
    expect(menuFor(grace, HOME)).toEqual(menuFor(legacyUser('Engineer')).filter((name) => name !== 'Pending approvals' && name !== 'Plant & equipment'));
    expect(menuFor(grace, 'plant-demo-2')).toEqual(menuFor(legacyUser('Operator')));
    expect(menuFor(grace, 'plant-partner')).toEqual([]);
  });
});

describe('menus of the guide roles (QA re-test 19 Oct)', () => {
  const menuOf = (role: string) => visibleNavigationItems(capabilitiesOf([role])).map((item) => item.name);

  it.each(['finance_maintainer', 'master_data_admin', 'integration_admin'])('%s has no Pending approvals: it decides no inbox kind', (role) => {
    expect(menuOf(role)).not.toContain('Pending approvals');
  });

  it.each(['finance_approver', 'production_accountant', 'quality_approver', 'metrology_approver', 'manager_approver'])('%s records its own delegations under "Approval delegations", not User management', (role) => {
    expect(menuOf(role)).toContain('Approval delegations');
    expect(menuOf(role)).not.toContain('User management');
  });

  it('an operator decides duplicate-stop merges (Pending approvals) but has no Equipment setup guide', () => {
    expect(menuOf('operator')).toContain('Pending approvals');
    expect(menuOf('operator')).not.toContain('Equipment setup guide');
  });
});

describe('navigation sections', () => {
  const sectionsOf = (role: string) =>
    groupNavigationItems(visibleNavigationItems(capabilitiesOf(effectiveRoles(legacyUser(role), { tenantId: HOME })))).map(
      (group) => group.section.key,
    );

  it('every item belongs to a known section and items are listed section by section', () => {
    const keys = NAV_SECTIONS.map((section) => section.key);
    const positions = NAVIGATION_ITEMS.map((item) => keys.indexOf(item.section));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it('sections in display order (owner 22 Oct 2026): Overview, Daily operations, PLA, Downtime, Asset reliability, then configuration and admin', () => {
    expect(NAV_SECTIONS.map((section) => section.key)).toEqual(['overview', 'production', 'pla', 'downtime', 'reliability', 'setup', 'integration', 'administration']);
    expect(NAVIGATION_ITEMS.filter((item) => item.section === 'overview').map((item) => item.name)).toEqual(['Dashboard', 'Reports', 'Pending approvals']);
  });

  it('section labels use the agreed copy', () => {
    expect(NAV_SECTIONS.map((s) => s.label)).toEqual(['Overview', 'Daily operations', 'Production loss analysis (PLA)', 'Downtime analysis', 'Asset reliability', 'Configuration', 'Integration', 'Administration']);
  });

  it('every item has its own icon', () => {
    expect(new Set(NAVIGATION_ITEMS.map((item) => item.icon)).size).toBe(NAVIGATION_ITEMS.length);
  });

  it.each([
    ['SuperAdmin', ['overview', 'production', 'pla', 'downtime', 'reliability', 'setup', 'integration', 'administration']],
    // owner 10 Dec 2026: every analysis role lists Unit state, so it sees the Integration section with that entry only
    ['TenantAdmin', ['overview', 'production', 'pla', 'downtime', 'reliability', 'setup', 'integration', 'administration']],
    ['Manager', ['overview', 'production', 'pla', 'downtime', 'reliability', 'setup', 'integration', 'administration']],
    // engineers and operators have no administration page any more (master data and finance moved to Setup)
    ['Engineer', ['overview', 'production', 'pla', 'downtime', 'reliability', 'setup', 'integration']],
    // operators keep the standby log (Production rules) and read the code libraries (Codes & failures)
    ['Operator', ['overview', 'production', 'pla', 'downtime', 'reliability', 'setup', 'integration']],
  ])('a %s sees only the sections that hold one of its items', (role, sections) => {
    expect(sectionsOf(role)).toEqual(sections);
  });

  it('a viewer in a plant where it has no role sees no section at all', () => {
    expect(groupNavigationItems(visibleNavigationItems(capabilitiesOf([])))).toEqual([]);
  });

  it('active item: own path and sub-paths only, plus activeAlso prefixes', () => {
    const byHref = (href: string) => NAVIGATION_ITEMS.find((item) => item.href === href)!;
    expect(isNavItemActive(byHref('/equipment-setup'), '/equipment-setup')).toBe(true);
    expect(isNavItemActive(byHref('/admin'), '/equipment-setup')).toBe(false);
    expect(isNavItemActive(byHref('/master-data/units'), '/equipment-setup')).toBe(false);
    expect(byHref('/equipment-setup').section).toBe('setup');
    expect(isNavItemActive(byHref('/rca'), '/rca')).toBe(true);
    expect(isNavItemActive(byHref('/rca'), '/rca/cases/1')).toBe(true);
    expect(isNavItemActive(byHref('/rca'), '/rca-knowledge-base')).toBe(false);
    expect(isNavItemActive(byHref('/rca-knowledge-base'), '/rca-knowledge-base')).toBe(true);
    // page 9 ruling 2: /plans/… is the PLA entry "Period accounting"; the plan's own page stays under Plans
    expect(isNavItemActive(byHref('/planning'), '/plans/p1/periods/x')).toBe(false);
    expect(isNavItemActive(byHref('/period-accounting'), '/plans/p1/periods/x')).toBe(true);
    expect(isNavItemActive(byHref('/planning'), '/planning/plans/p1')).toBe(true);
  });

  it.each([
    ['/connectivity/source-authority', '/connectivity/source-authority'],
    ['/connectivity/source-authority/v2', '/connectivity/source-authority'],
    ['/connectivity', '/connectivity'],
    ['/connectivity/jobs', '/connectivity'],
    ['/plans/p1/periods/x', '/period-accounting'],
    // Setup entries own their pages and the /planning sub-pages of profiles and calendars (21 Oct 2026)
    ['/planning/calendars/v1', '/setup/calendars'],
    ['/planning/profiles/p1/edit', '/setup/calendars'],
    ['/planning/plans/p1', '/planning'],
    ['/master-data/assets/a1', '/master-data/units'],
    ['/master-data/failure-dictionary', '/master-data/codes-rules'],
    ['/master-data/unit-state', '/master-data/unit-state'],
    ['/setup/hierarchy', '/setup/plants'],
    ['/setup/plant-settings', '/setup/plants'],
    ['/setup/profiles', '/setup/calendars'],
    ['/finance/policies/p1', '/setup/loss-accounting'],
    ['/master-data/rca/causes', '/master-data/rca/templates'],
    ['/master-data/work-orders', '/master-data/work-orders'],
  ])('one highlighted item for %s: the longest match (%s)', (pathname, href) => {
    expect(activeNavItem(NAVIGATION_ITEMS, pathname)?.href).toBe(href);
  });

  it('no highlighted item for a path outside the menu', () => {
    expect(activeNavItem(NAVIGATION_ITEMS, '/nowhere')).toBeUndefined();
  });

  it('UI review 9.1: the rail stays on Period accounting while its page waits for a plan choice, and on the plan', () => {
    for (const pathname of ['/period-accounting', '/plans/p1']) {
      const active = activeNavItem(NAVIGATION_ITEMS, pathname);
      expect(active?.name, pathname).toBe('Period accounting');
      expect(active?.section, pathname).toBe('pla');
    }
  });

  it('lists no development-only item without a route', () => {
    expect(NAVIGATION_ITEMS.some((item) => item.href === '/data-seeding')).toBe(false);
  });
});

// X-1 / page 47 N1 (owner D24): a sidebar entry opens the first page of its area the reader may open
describe('sidebar entry targets', () => {
  const hrefOf = (roles: string[], name: string) => visibleNavigationItems(capabilitiesOf(roles)).find((item) => item.name === name)?.href;

  it('an operator: Production rules opens Standby equipment, the first rules page it may open', () => {
    expect(hrefOf(['operator'], 'Production rules')).toBe('/master-data/standby-equipment');
  });

  it('a reliability engineer reads Production rules (page 51 Ask 51.2), so the entry opens Stop and plan policy', () => {
    expect(hrefOf(['reliability_engineer'], 'Production rules')).toBe('/master-data/stop-policy');
  });

  it('a manager approver: Production rules opens Stop and plan policy; Plant & equipment opens Assets (units stay closed to him)', () => {
    expect(hrefOf(['manager_approver'], 'Production rules')).toBe('/master-data/stop-policy');
    expect(hrefOf(['manager_approver'], 'Plant & equipment')).toBe('/master-data/assets');
  });

  // page 48 Ask 48.3: period writers open Plant flow, the one Plant & equipment page they may open
  it.each([['production_engineer'], ['production_accountant']])('%s: Plant & equipment is listed and opens Plant flow', (role) => {
    expect(hrefOf([role], 'Plant & equipment')).toBe('/master-data/plant-flow');
  });

  it('Plant setup and Loss accounting & valuation open the first tab the reader may open (10 Dec 2026)', () => {
    expect(hrefOf(['TenantAdmin'], 'Plant setup')).toBe('/setup/plants');
    expect(hrefOf(['production_accountant'], 'Plant setup')).toBe('/setup/plant-settings');
    expect(hrefOf(['master_data_admin'], 'Plant setup')).toBe('/setup/hierarchy');
    expect(hrefOf(['TenantAdmin'], 'Loss accounting & valuation')).toBe('/setup/loss-accounting');
    expect(hrefOf(['viewer'], 'Loss accounting & valuation')).toBe('/finance');
  });

  it('a master-data administrator keeps the entries’ own pages', () => {
    expect(hrefOf(['master_data_admin'], 'Production rules')).toBe('/master-data/stop-policy');
    expect(hrefOf(['master_data_admin'], 'Plant & equipment')).toBe('/master-data/units');
  });

  it('other entries keep their own page; the static list and the route gates keep the fixed href', () => {
    const plant = NAVIGATION_ITEMS.find((item) => item.name === 'Plant & equipment')!;
    const events = NAVIGATION_ITEMS.find((item) => item.name === 'Event Hub')!;
    expect(plant.href).toBe('/master-data/units');
    expect(entryHref(events, capabilitiesOf(['manager_approver']))).toBe('/events');
    expect(entryHref(plant, capabilitiesOf(['viewer']))).toBe('/master-data/units');
  });

  it('Production units stay highlighted under Plant & equipment when the entry opens another page', () => {
    const visible = visibleNavigationItems(capabilitiesOf(['manager_approver']));
    expect(activeNavItem(visible, '/master-data/units/u1')?.name).toBe('Plant & equipment');
    expect(activeNavItem(visible, '/master-data/assets')?.name).toBe('Plant & equipment');
  });
});
