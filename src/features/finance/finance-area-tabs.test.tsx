import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { FinancePage } = await import('./finance-page');
const { PolicyNewPage } = await import('./policies/policy-new-page');
const { ADMINISTRATION_ROUTES } = await import('@/app/routes/administration');

const show = (node: JSX.Element, path: string, route: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route} element={node} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const row = () => screen.getByRole('navigation', { name: 'Pages of this setup area' });
const Where = () => <p data-testid="where">{`${useLocation().pathname}${useLocation().search}`}</p>;

// owner 14 Dec 2026: the entry's tabs top right in the header — Loss accounting rules · Valuation policy · Demand
describe('Loss accounting & valuation tab row', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    stubV2Fetch(() => undefined);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('the list page: Loss accounting rules · Valuation policy · Demand as links in the header (USD only: no Exchange rates), the ?tab= one highlighted', () => {
    show(<FinancePage />, '/finance?tab=demand', '/finance');
    expect(row().closest('header')).not.toBeNull();
    expect(within(row()).getAllByRole('link').map((link) => link.textContent)).toEqual(['Loss accounting rules', 'Valuation policy', 'Demand']);
    expect(within(row()).getByRole('link', { current: 'page' })).toHaveTextContent('Demand');
    expect(screen.queryByTestId('tab-fx-rates')).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('an old /finance?tab=fx bookmark shows the policy versions (review focus 3)', async () => {
    show(<FinancePage />, '/finance?tab=fx', '/finance');
    expect(within(row()).getByRole('link', { current: 'page' })).toHaveTextContent('Valuation policy');
    expect(await screen.findByRole('heading', { level: 2, name: 'Policy versions' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Exchange rates' })).toBeNull();
  });

  it('an old /finance/fx/<id> link lands on /finance (review focus 3)', async () => {
    const old = ADMINISTRATION_ROUTES.find((route) => route.path === '/finance/fx/:fxId');
    render(
      <MemoryRouter initialEntries={['/finance/fx/0b1d5a3e-7c2f-4e8a-9d61-3f0c2b7a9e14']}>
        <Routes>
          <Route path="/finance/fx/:fxId" element={old?.element} />
          <Route path="/finance" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
    expect((await screen.findByTestId('where')).textContent).toBe('/finance');
  });

  it('a new policy version is a sub page: "Loss accounting & valuation › New policy version", the parent clickable, no tab row', () => {
    show(<PolicyNewPage />, '/finance/policies/new', '/finance/policies/new');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/finance?tab=policies');
    expect(screen.queryByRole('navigation', { name: 'Pages of this setup area' })).toBeNull();
    expect(screen.queryByTestId('page-back')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'New policy version' })).toBeInTheDocument();
  });
});
