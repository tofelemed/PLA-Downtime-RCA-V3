import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { DemandStatusView } from '@/api/v2/types/valuation';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));

const { FinancePage } = await import('./finance-page');
const { DemandActions } = await import('./demand/demand-actions');
const { hiddenPolicySettings } = await import('./model/policy-settings');
const { PolicyNewPage } = await import('./policies/policy-new-page');

function open(node: JSX.Element, at = '/finance') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Test data only. */
const DEMAND = { id: 'd1', productId: 'p1', status: 'demand_constrained', evidence: 'Sold out in October', version: 2, state: 'draft', effectiveFrom: '2026-10-01T00:00:00Z', effectiveTo: null, createdBy: 'user-darya', approvedBy: null, approvedAt: null, rowVersion: 1 } as unknown as DemandStatusView;

describe('page 55 — Valuation (owner D24)', () => {
  let calls: V2Call[];
  beforeEach(() => {
    actAs('finance_approver', 'user-kamran');
    calls = stubV2Fetch((call) => {
      if (call.method === 'POST') return jsonResponse(200, { ...DEMAND, state: 'approved', revaluation: null });
      if (call.url.pathname.endsWith('/valuation-policies')) return jsonResponse(200, listPage([]));
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the eyebrow "Configuration"; "Profile valuation rates ↗" in the Policy versions card head (Ask 55.4); the "!" names the finance approver', async () => {
    open(<FinancePage />);
    const heading = await screen.findByRole('heading', { level: 1 });
    expect(within(heading.closest('header') as HTMLElement).getByText('Configuration')).toBeTruthy();
    const link = await screen.findByTestId('valuation-rates-link');
    expect(link.closest('[data-testid="section-head"]')).not.toBeNull();
    expect(link).toHaveAttribute('href', '/setup/profiles');
    expect(link.querySelector('[data-exit-glyph]')).toBeTruthy();
    expect(await screen.findByTestId('policy-not-approved')).toHaveAccessibleName(/finance approver/);
    expect(screen.getByTestId('policy-not-approved')).not.toHaveAccessibleName(/manager approver/);
  });

  it('demand approval asks first: "Approve demand status version 2?"; confirming posts the approval', async () => {
    open(<DemandActions status={DEMAND} />);
    fireEvent.click(screen.getByTestId('demand-approve'));
    const dialog = await screen.findByRole('alertdialog', { name: 'Approve demand status version 2?' });
    // finance V7: opening the confirmation posts nothing; only its confirm button approves
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve demand status' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url.pathname.endsWith('/demand-statuses/d1/approve'))).toBe(true));
  });

  it('every stored policy setting is shown in words (Ask 55.2); an older version reads "Not stated"; no FX setting (USD only)', () => {
    const codes = [{ id: 'c1', code: 'Q-SCR', name: 'Off-spec scrap' }];
    const shown = hiddenPolicySettings({ fxAverageMaxDeviation: '0.05', qualityDispositions: { c1: 'scrap' }, defaultQualityDisposition: 'downgrade', manualLineHours: true }, codes);
    expect(Object.keys(shown)).toEqual(['economic']);
    expect(shown.economic.map((s) => s.label)).toEqual(['Quality cost codes', 'Quality loss without a mapped code', 'Manual downtime lines']);
    expect(shown.economic[0].text).toMatch(/^Off-spec scrap · Q-SCR: /);
    expect(shown.economic[2].text).toBe('Get an hourly cost');
    const older = hiddenPolicySettings({}, codes);
    expect(older.economic.map((s) => s.text)).toEqual(['None', 'Not stated', 'Not stated']);
  });

  it('USD only (owner decision 9): the new-version form states "Reporting currency" USD; no currency checkbox, no exchange-rate field', async () => {
    actAs('finance_maintainer', 'user-darya');
    open(<PolicyNewPage />, '/finance/policies/new');
    const fact = await screen.findByTestId('policy-reporting-currency');
    expect(within(fact).getByText('Reporting currency')).toBeInTheDocument();
    expect(within(fact).getByText('USD')).toBeInTheDocument();
    expect(screen.queryAllByRole('checkbox', { name: /IRR|USD/ })).toEqual([]);
    expect(screen.queryByTestId('exchange-rate-fields')).toBeNull();
    expect(screen.queryByLabelText(/Exchange-rate table|Exchange rate table|Rate date|FX date rule|Currency conversion/)).toBeNull();
  });
});
