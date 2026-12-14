import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { MasterDataNav } = await import('./master-data-nav');
const { MasterDataOverviewPage } = await import('../overview/master-data-overview-page');

const wrap = (node: ReactNode, path = '/master-data') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
    </QueryClientProvider>,
  );

const LINKS = { name: 'Pages of this setup area' };
const linkNames = () => within(screen.getByRole('navigation', LINKS)).getAllByRole('link').map((l) => l.textContent);

describe('master-data links by capability', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  // owner 21 Oct 2026: the link row shows the pages of the current Setup entry only, in setup order (10 Dec 2026)
  it.each([
    ['/master-data/assets', ['Production units', 'Assets', 'Products', 'Plant flow']],
    ['/master-data/failure-dictionary', ['Code libraries', 'Rules', 'Failure dictionary']],
    ['/master-data/standby-equipment', ['Stop and plan policy', 'Unit impact rules', 'Standby equipment']],
    ['/master-data/rca/causes', ['RCA templates', 'Cause library', 'Verification checklists', 'RCA triggers']],
  ])('a master-data admin on %s sees the pages of that setup entry', (path, names) => {
    actAs('master_data_admin');
    wrap(<MasterDataNav />, path);
    expect(linkNames()).toEqual(names);
  });

  it.each([
    ['/setup/hierarchy', ['Organizations & plants', 'Plant settings', 'Plant hierarchy']],
    ['/setup/profiles', ['Calendars & crews', 'Profiles & rates']],
    ['/finance', ['Loss accounting rules', 'Valuation policy', 'Demand']],
  ])('a super administrator on %s sees the tabs of its Configuration entry (10 Dec 2026)', (path, names) => {
    actAs('SuperAdmin');
    wrap(<MasterDataNav />, path);
    expect(linkNames()).toEqual(names);
  });

  const current = () => within(screen.getByRole('navigation', LINKS)).getByRole('link', { current: 'page' }).textContent;

  // SETUP_UX_FIXES Phase 3: the row stays on record / form pages, the record's list highlighted
  it.each([
    ['/master-data/assets/a1', 'Assets'],
    ['/master-data/assets/new?unitId=u1&back=%2Fmaster-data%2Funits%2Fu1', 'Assets'],
    ['/master-data/units/new', 'Production units'],
    ['/master-data/rca/templates/t1', 'RCA templates'],
    ['/master-data/codes-rules', 'Code libraries'],
    ['/master-data/codes-rules?tab=rules', 'Rules'],
    ['/master-data/codes-rules/rules/r1?tab=versions', 'Rules'],
    ['/master-data/codes-rules/rules/new', 'Rules'],
    ['/master-data/codes-rules/reason-codes/c1', 'Code libraries'],
  ])('on %s the row highlights %s', (path, name) => {
    actAs('master_data_admin');
    wrap(<MasterDataNav />, path);
    expect(current()).toBe(name);
  });

  // owner 14 Dec 2026: Valuation's two lists are two entry tabs, by address
  it.each([
    ['/finance', 'Valuation policy'],
    ['/finance?tab=demand', 'Demand'],
    ['/finance/policies/p1', 'Valuation policy'],
  ])('on %s the Loss accounting & valuation row highlights %s', (path, name) => {
    actAs('SuperAdmin');
    wrap(<MasterDataNav />, path);
    expect(current()).toBe(name);
  });

  it('Codes & failures is one row: Code libraries · Rules · Failure dictionary, by address (no nested tabs)', () => {
    actAs('master_data_admin');
    wrap(<MasterDataNav />, '/master-data/codes-rules');
    expect(screen.getByTestId('tab-codes')).toHaveAttribute('href', '/master-data/codes-rules');
    expect(screen.getByTestId('tab-rules')).toHaveAttribute('href', '/master-data/codes-rules?tab=rules');
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it.each(['/master-data/work-orders'])('a single-page entry (%s) has no link row', (path) => {
    actAs('master_data_admin');
    wrap(<MasterDataNav />, path);
    expect(screen.queryByRole('navigation', LINKS)).toBeNull();
  });

  it('a reliability engineer sees the pages it writes and, as an analysis role, the Production rules it reads (page 51 Ask 51.2)', () => {
    actAs('reliability_engineer');
    wrap(<MasterDataNav />, '/master-data/standby-equipment');
    expect(linkNames()).toEqual(['Stop and plan policy', 'Unit impact rules', 'Standby equipment']);
  });

  it('a manager approver sees the failure dictionary tab (page 50 Ask 50.1)', () => {
    actAs('manager_approver');
    wrap(<MasterDataNav />, '/master-data/codes-rules');
    expect(linkNames()).toEqual(['Code libraries', 'Rules', 'Failure dictionary']);
  });

  it('an operator sees every page it can open, and no row for a single page (QA L1)', () => {
    actAs('operator');
    wrap(<MasterDataNav />, '/master-data/standby-equipment');
    expect(screen.queryByRole('navigation', LINKS)).toBeNull();
  });

  // X-2 / Ask 47.2 (owner D24): the server lets manager approvers write assets and the hierarchy; units stay with the master-data admins
  it('a manager approver sees Assets, Products and Plant flow in the Plant & equipment row (Plant hierarchy is in Plant setup)', () => {
    actAs('manager_approver');
    wrap(<MasterDataNav />, '/master-data/assets');
    expect(linkNames()).toEqual(['Assets', 'Products', 'Plant flow']);
  });

  // X-2 / Ask 48.3 (owner D24): period writers read the routes and record buffer levels
  it('a production engineer reaches Plant flow (its only Plant & equipment page: no row)', () => {
    actAs('production_engineer');
    wrap(<MasterDataNav />, '/master-data/plant-flow');
    expect(screen.queryByRole('navigation', LINKS)).toBeNull();
  });

  it('the overview of an approver without master-data rights lists its pages instead of refusing', () => {
    stubV2Fetch(() => undefined);
    actAs('manager_approver');
    wrap(<MasterDataOverviewPage />);
    const pages = within(screen.getByRole('list', { name: 'Master data pages you can open' })).getAllByRole('link').map((l) => l.textContent);
    // X-2 / Ask 47.2 (owner D24): manager approvers write assets on the server, so they open Assets too;
    // page 50 Ask 50.1: they write the failure dictionary; page 54 Ask 54.1: RCA writers open the RCA library
    // 10 Dec 2026: every configuration page it may open, in setup order
    expect(pages).toEqual([
      'Plant settings', 'Plant hierarchy', 'Assets', 'Products', 'Plant flow', 'Codes & rules', 'Failure dictionary', 'Stop and plan policy', 'Unit impact rules',
      'Standby equipment', 'Calendars & crews', 'Profiles & rates', 'Loss accounting rules', 'Valuation', 'RCA templates', 'Cause library', 'Verification checklists', 'RCA triggers',
      'Work-order operations',
    ]);
    expect(screen.queryByText(/don't have permission/)).toBeNull();
  });

  it('a production engineer can reach codes without master-data write access', () => {
    stubV2Fetch(() => undefined);
    actAs('production_engineer');
    wrap(<MasterDataOverviewPage />);
    const pages = within(screen.getByRole('list', { name: 'Master data pages you can open' })).getAllByRole('link').map((l) => l.textContent);
    // page 48 Ask 48.3: production engineers record buffer levels, so Plant flow opens for them too;
    // page 51 Ask 51.2: analysis roles read Production rules
    expect(pages).toEqual(['Plant flow', 'Codes & rules', 'Stop and plan policy', 'Unit impact rules', 'Calendars & crews', 'Profiles & rates', 'Valuation', 'RCA triggers']);
    expect(screen.queryByText(/don't have permission/)).toBeNull();
  });
});
