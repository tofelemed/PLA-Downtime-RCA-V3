import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { FinancePage } = await import('./finance-page');

const policy = (approved: boolean) => ({
  id: 'p2', version: 2, approved, approvedBy: null, approvedAt: null, effectiveFrom: '2026-10-17T02:30:00.000Z', effectiveTo: null,
  body: { defaultBasis: 'contribution_margin' }, reportingCurrencies: ['IRR', 'USD'], notes: null, createdBy: 'author-1', createdAt: '2026-10-10T00:00:00.000Z',
});

function open(at: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path="/finance" element={<FinancePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const footerLabels = (dialog: HTMLElement) => within(dialog).getAllByRole('button').filter((b) => /^(Cancel|Save draft)$/.test(b.textContent ?? '')).map((b) => b.textContent);

describe('Valuation cleanup', () => {
  let approved: boolean;
  let empty: boolean;
  beforeEach(() => {
    actAs('SuperAdmin', 'someone-else');
    approved = true;
    empty = false;
    stubV2Fetch((call) => {
      if (call.method !== 'GET') return undefined;
      const path = call.url.pathname;
      if (empty) return jsonResponse(200, listPage([]));
      if (path.endsWith('/valuation-policies')) return jsonResponse(200, listPage([policy(approved)]));
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('no description or zone line; the revaluation note is in the card help; the profile valuation-rates link sits in the Policy versions card head (page 55 Ask 55.4; owner 14 Dec 2026)', async () => {
    open('/finance');
    await screen.findByTestId('policy-row');
    expect(screen.queryByText(/Times in/)).toBeNull();
    expect(screen.queryByText(/An approval queues a recalculation/)).toBeNull();
    expect(screen.queryByText(/are kept on each production profile:/)).toBeNull();
    const header = screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;
    // page 55 rulings 1, 3, 6: the header is the eyebrow and the title; the add button and the help sit in the card head
    expect(within(header).queryByTestId('recalculation-notice')).toBeNull();
    const head = screen.getByRole('heading', { level: 2, name: 'Policy versions' }).closest('[data-testid="section-head"]') as HTMLElement;
    expect(within(head).getByTestId('valuation-rates-link')).toHaveAttribute('href', '/setup/profiles');
    expect(within(header).queryByTestId('policy-new')).toBeNull();
    expect(screen.getByTestId('policy-new')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'About this card: Policy versions' })).toBeInTheDocument();
  });

  it('policies: a titled card; an approved policy shows no banner (what it means is in the help)', async () => {
    open('/finance');
    await screen.findByTestId('policy-row');
    expect(screen.getByRole('heading', { level: 2, name: 'Policy versions' })).toBeInTheDocument();
    expect(screen.queryByTestId('policy-banner')).toBeNull();
    expect(screen.queryByText('A valuation policy version is approved')).toBeNull();
  });

  it('policies: without an approved version the warning stays visible', async () => {
    approved = false;
    open('/finance');
    // owner 14 Dec 2026: the card's one "!" says it, on hover and to assistive technology
    expect(await screen.findByTestId('policy-not-approved')).toHaveAccessibleName(/No approved valuation policy/);
    expect(screen.getByTestId('policy-banner')).toHaveAttribute('data-approved', 'false');
  });

  it('demand: a titled card; the add dialog has an ⓘ instead of a description and Cancel then Save draft', async () => {
    open('/finance?tab=demand');
    expect(await screen.findByRole('heading', { level: 2, name: 'Demand statuses' })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('demand-new'));
    const dialog = await screen.findByRole('dialog', { name: 'New demand status draft' });
    expect(dialog).toHaveAccessibleDescription(/approves it before the economic view uses it/);
    expect(within(dialog).queryByRole('button', { name: 'About this entry' })).toBeNull();
    expect(footerLabels(dialog)).toEqual(['Cancel', 'Save draft']);
  });

  it('empty lists say what to do next, not the title again', async () => {
    empty = true;
    const { unmount } = open('/finance');
    expect(await screen.findByText('Create a policy version; losses stay unvalued until one is approved.')).toBeInTheDocument();
    unmount();
    open('/finance?tab=demand');
    expect(await screen.findByText('Without an approved status, the economic view of lost output stays unvalued.')).toBeInTheDocument();
  });
});
