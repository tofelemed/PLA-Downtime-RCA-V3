import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { ValuationPolicyView } from '@/api/v2/types/valuation';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { PolicyApprove } = await import('./policies/policy-approve');
const { PolicyTable } = await import('./policies/policy-table');
const { FinanceCardActions: FinanceHeaderActions } = await import('./finance-header-actions');

interface Call {
  method: string;
  url: URL;
  headers: Headers;
  body: Record<string, unknown> | null;
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const refusal = (code: string, extra: Record<string, unknown> = {}) => ({ code, message: code, correlationId: 'corr-1', retryable: false, ...extra });

const POLICY: ValuationPolicyView = {
  id: 'p3', version: 3, approved: false, approvedBy: null, approvedAt: null, effectiveFrom: '2026-11-01T02:30:00.000Z', effectiveTo: null,
  // a version 4 body as the server stores it (USD only, owner decision 9: no FX field)
  body: { defaultBasis: 'contribution_margin', timeBasisRule: 'exclusive', reportingCurrencies: ['USD'] },
  reportingCurrencies: ['USD'], notes: null, createdBy: 'author-1', createdAt: '2026-10-10T00:00:00.000Z',
};

describe('finance — valuation policy commands (USD only: no exchange rates)', () => {
  let calls: Call[];
  let reply: (call: Call) => Response;
  let client: QueryClient;
  const wrap = (node: ReactNode) =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>{node}</MemoryRouter>
      </QueryClientProvider>,
    );

  beforeEach(() => {
    actAs('SuperAdmin', 'author-1');
    calls = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      const call = { method: init.method ?? 'GET', url: new URL(url), headers: new Headers(init.headers), body: init.body ? JSON.parse(String(init.body)) : null };
      calls.push(call);
      return reply(call);
    }));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin', 'author-1');
  });

  const posts = () => calls.filter((call) => call.method === 'POST');

  it('SuperAdmin sees approval controls for their own valuation policy', () => {
    actAs('SuperAdmin', 'author-1');
    wrap(<PolicyApprove policy={{ ...POLICY, createdBy: 'author-1' }} status="unapproved" />);
    expect((screen.getByTestId('policy-approve-start') as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByTestId('sod-disabled')).toBeNull();
  });

  it('a SEPARATION_OF_DUTIES refusal from the server is still shown as such (fallback)', async () => {
    reply = (call) =>
      call.method === 'POST' ? json(403, refusal('SEPARATION_OF_DUTIES', { message: 'a valuation policy version is approved by someone other than its author' })) : json(200, { items: [], nextCursor: null });
    actAs('finance_approver', 'approver-2');
    wrap(<PolicyApprove policy={POLICY} status="unapproved" />);
    fireEvent.click(screen.getByTestId('policy-approve-start'));
    fireEvent.click(await screen.findByRole('button', { name: 'Approve version 3' }));
    await waitFor(() => expect(screen.getByTestId('refusal').getAttribute('data-kind')).toBe('duties'));
    expect(screen.getByTestId('refusal').textContent).not.toMatch(/SEPARATION_OF_DUTIES/);
    expect(posts()[0].url.pathname).toMatch(/\/v2\/valuation-policies\/p3\/approve$/);
  });

  it('the policy table names the author and the status in words; no policy keys or ids', () => {
    reply = () => json(200, { items: [], nextCursor: null });
    const rows = [POLICY, { ...POLICY, id: 'p1', version: 1, reportingCurrencies: [], createdBy: null }, { ...POLICY, id: 'p2', version: 2, approved: true, approvedAt: '2026-10-10T00:00:00.000Z', createdBy: 'other' }];
    wrap(<PolicyTable policies={rows} />);
    const statuses = screen.getAllByTestId('policy-row').map((row) => row.getAttribute('data-status'));
    expect(statuses).toEqual(['unapproved', 'placeholder', 'approved']);
    const text = screen.getByRole('table').textContent ?? '';
    expect(text).toMatch(/\(you\)/);
    expect(text).not.toMatch(/Another user/);
    expect(text).toMatch(/Earlier setup \(no currency\)/);
    expect(text).toMatch(/Contribution margin/);
    expect(text).not.toMatch(/contribution_margin|XXX|p3/);
  });

  describe('controls follow the finance role sets (SME V1)', () => {
    it('the author who can approve sees the policy approval disabled with the separation-of-duties reason beside it (page 55 F16)', () => {
      reply = () => json(200, {});
      actAs('finance_approver', 'author-1');
      wrap(<PolicyApprove policy={POLICY} status="unapproved" />);
      const button = screen.getByTestId('policy-approve-start') as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      expect(button).toHaveAccessibleDescription(/separation of duties/);
    });

    it('canApproveValuation / canMaintainValuation: an engineer sees neither approval nor "New policy version"; a viewer gets the Read-only hint', () => {
      reply = () => json(200, { items: [POLICY], nextCursor: null });
      actAs('Engineer');
      wrap(<PolicyApprove policy={POLICY} status="unapproved" />);
      expect(screen.queryByTestId('policy-approve-start')).toBeNull();
      actAs('viewer');
      wrap(<FinanceHeaderActions tab="policies" />);
      expect(screen.queryByTestId('policy-new')).toBeNull();
      expect(screen.getByTestId('read-only-hint')).toBeTruthy();
    });

    it('the page header carries the add action of the active tab only (SETUP_UX_FIXES Phase 4)', () => {
      reply = () => json(200, { items: [], nextCursor: null });
      actAs('finance_maintainer');
      const expected = { policies: 'policy-new', demand: 'demand-new' } as const;
      for (const [tab, testId] of Object.entries(expected)) {
        const view = wrap(<FinanceHeaderActions tab={tab as keyof typeof expected} />);
        expect(Object.values(expected).filter((id) => view.queryByTestId(id))).toEqual([testId]);
        view.unmount();
      }
      expect(screen.queryByTestId('policy-new')).toBeNull();
    });
  });
});
