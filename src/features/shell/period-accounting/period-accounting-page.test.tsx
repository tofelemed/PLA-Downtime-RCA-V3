import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { actAs } from '@/test/acting-user';

const sonner = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('@/components/ui/sonner', () => sonner);
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
const plans = vi.hoisted(() => ({ reply: null as unknown }));
vi.mock('@/api/v2/queries/plans', () => ({ usePlans: () => plans.reply }));

const { PeriodAccountingPage } = await import('./period-accounting-page');

const NOW = Date.now();
const at = (offsetHours: number) => new Date(NOW + offsetHours * 3_600_000).toISOString();
const valid = (id: string, unitId = 'u1') => ({ id, name: `Plan ${id}`, version: { unitId, approvalState: 'approved', validFrom: at(-12), validTo: at(12) } });
const loaded = (items: unknown[]) => ({ data: { pages: [{ items, nextCursor: null }] }, hasNextPage: false, isError: false, error: null, refetch: vi.fn() });

function Where() {
  const { pathname } = useLocation();
  return <output data-testid="where">{pathname}</output>;
}

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/period-accounting']}>
        <Routes>
          <Route path="/period-accounting" element={<><PeriodAccountingPage /><Where /></>} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

/** UI review 9.1, owner D17: with none or several plans valid today the entry stays on page 9's own frame (was: the plan list and a toast). */
describe('/period-accounting', () => {
  beforeEach(() => {
    sonner.toast.mockClear();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items: [], nextCursor: null }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    actAs('SuperAdmin');
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['no plan', [], 'No plan is valid today: choose one in the plan field.'],
    ['several plans', [valid('p1'), valid('p2', 'u2')], 'Several plans are valid today: choose one in the plan field.'],
  ])('with %s valid today it stays on the page: header, the plan field with nothing chosen, one line, no toast', async (_case, items, note) => {
    plans.reply = loaded(items);
    renderPage();
    expect(await screen.findByText(note)).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/period-accounting$/);
    expect(screen.getByRole('heading', { level: 1, name: 'Period accounting' })).toBeInTheDocument();
    expect(screen.getByText('Production loss analysis')).toBeInTheDocument();
    const band = screen.getByRole('group', { name: 'Plan' });
    expect(within(band).getByRole('combobox', { name: 'Plan' })).toHaveAttribute('placeholder', 'Choose a plan');
    expect(within(band).queryByRole('button', { name: 'Newer plan' })).toBeNull();
    expect(within(band).getByRole('link', { name: 'All plans' })).toHaveAttribute('href', '/planning');
    expect(within(band).queryByRole('link', { name: 'Plan' })).toBeNull();
    expect(sonner.toast).not.toHaveBeenCalled();
  });

  it('with one plan valid today it opens that plan, as before', async () => {
    plans.reply = loaded([valid('p1'), { ...valid('old'), version: { ...valid('old').version, validTo: at(-12), validFrom: at(-36) } }]);
    renderPage();
    expect(await screen.findByTestId('where')).toHaveTextContent(/^\/plans\/p1$/);
    expect(sonner.toast).not.toHaveBeenCalled();
  });

  it('page 9 ruling 23: while the plan list loads the header is the eyebrow and the title', () => {
    plans.reply = { data: undefined, hasNextPage: false, isError: false, error: null, refetch: vi.fn() };
    renderPage();
    expect(screen.getByText('Production loss analysis')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Period accounting' })).toBeInTheDocument();
  });
});
