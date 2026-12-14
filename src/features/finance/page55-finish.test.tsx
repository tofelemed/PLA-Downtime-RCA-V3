import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));
vi.mock('@/features/ux-kit/labels/use-user-names', async (original) => ({
  ...(await original<typeof import('@/features/ux-kit/labels/use-user-names')>()),
  useUserNames: () => ({ nameOf: (id: string | null | undefined) => ({ 'user-darya': 'Darya', 'user-kamran': 'Kamran' })[id ?? ''] ?? 'Former user' }),
}));

const { FinancePage } = await import('./finance-page');
const { PolicyDetailPage } = await import('./policies/policy-detail-page');
const { PolicyNewPage } = await import('./policies/policy-new-page');

/** Test data only: HDPE-TRAIN's two policy versions as the proposal describes them (names illustrative). */
const BODY = { defaultBasis: 'economic_impact', timeBasisRule: 'exclusive', fxPolicy: 'snapshot', fxRateType: 'economic', fxDateRule: 'event_date', demandRule: 'demand_constrained_only' };
const V2 = {
  id: 'pol-2', version: 2, approved: true, inForce: true, reportingCurrencies: ['IRR', 'USD'], body: BODY, effectiveFrom: '2026-10-17T02:30:00.000Z', effectiveTo: null,
  createdBy: 'user-darya', approvedBy: 'user-kamran', approvedAt: '2026-10-18T12:10:00.000Z', selfDecided: false, notes: null, backdateReason: null, restateApproved: false,
};
// UI review 55.1: as stored, version 1's window stays open; the server's `validUntil` says where its use ends
const V1 = { ...V2, id: 'pol-1', version: 1, inForce: false, effectiveFrom: '1970-01-01T00:00:00.000Z', effectiveTo: null, validUntil: '2026-10-17T02:30:00.000Z', createdBy: null, approvedBy: null, approvedAt: null };
const V3 = { ...V2, id: 'pol-3', version: 3, approved: false, inForce: false, approvedBy: null, approvedAt: null, effectiveFrom: '2026-11-01T02:30:00.000Z' };
const DEMAND = {
  id: 'd1', productId: 'p1', status: 'demand_constrained', evidence: 'Sold out in October', version: 2, state: 'draft', effectiveFrom: '2026-10-31T20:30:00.000Z', effectiveTo: null,
  createdBy: 'user-darya', approvedBy: null, approvedAt: null, rowVersion: 1,
};

const narrow = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

function open(at: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path="/finance" element={<FinancePage />} />
          <Route path="/finance/policies/new" element={<PolicyNewPage />} />
          <Route path="/finance/policies/:policyId" element={<PolicyDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const card = (name: string) => screen.getByRole('heading', { level: 2, name }).closest('section') as HTMLElement;
const headOf = (section: HTMLElement) => within(section).getByTestId('section-head');
const pageHeader = () => screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;

describe('page 55 — the layout items left out (owner D24)', () => {
  beforeEach(() => {
    actAs('finance_maintainer', 'user-darya');
    stubV2Fetch((call) => {
      if (call.method !== 'GET') return undefined;
      const path = call.url.pathname;
      if (path.endsWith('/valuation-policies/pol-2')) return jsonResponse(200, V2);
      if (path.endsWith('/valuation-policies/pol-3')) return jsonResponse(200, V3);
      if (path.endsWith('/valuation-policies')) return jsonResponse(200, listPage([V3, V2, V1]));
      if (path.endsWith('/demand-statuses')) return jsonResponse(200, listPage([DEMAND]));
      if (path.endsWith('/products')) return jsonResponse(200, listPage([{ id: 'p1', code: 'A', name: 'HDPE grade A' }]));
      if (path.endsWith('/impact-codes')) return jsonResponse(200, listPage([]));
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: eyebrow and title only; the add button and the help in the Policy versions card head (F4, F25); no foot strip', async () => {
    open('/finance');
    const header = (await screen.findByRole('heading', { level: 1, name: 'Loss accounting & valuation' })).closest('header') as HTMLElement;
    expect(within(header).queryByTestId('recalculation-notice')).toBeNull();
    expect(within(header).queryByTestId('policy-new')).toBeNull();
    const head = headOf(await waitFor(() => card('Policy versions')));
    expect(within(head).getByTestId('policy-new')).toBeInTheDocument();
    fireEvent.click(within(head).getByRole('button', { name: 'About this card: Policy versions' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Approving revalues the periods it covers');
    expect(screen.queryByTestId('finance-foot')).toBeNull();
  });

  // UI review 51.4: "In force" takes the status badge's place on the version in force; others keep their status
  it('policy columns (owner 14 Dec 2026: one value per cell, no constant currency column): Version · Status ("In force" in its place) · Valid short · Default valuation view · Author', async () => {
    open('/finance');
    const rows = await screen.findAllByTestId('policy-row');
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Version', 'Status', 'Valid', 'Default valuation view', 'Author']);
    const v2 = rows.find((r) => r.getAttribute('data-version') === '2')?.closest('tr') as HTMLElement;
    expect(within(v2).queryByTestId('policy-status')).toBeNull();
    expect(within(v2).getByTestId('in-force')).toHaveAttribute('data-state', 'approved');
    expect(v2).not.toHaveTextContent('Approved');
    expect(v2).toHaveTextContent('17 Oct 06:00 – open-ended');
    expect(v2).not.toHaveTextContent('IRR');
    const v1 = rows.find((r) => r.getAttribute('data-version') === '1')?.closest('tr') as HTMLElement;
    expect(v1).toHaveTextContent('From the start – 17 Oct 06:00');
    expect(v1).toHaveTextContent('System');
    expect(within(rows.find((r) => r.getAttribute('data-version') === '3')?.closest('tr') as HTMLElement).getByTestId('policy-status')).toHaveAttribute('data-tone', 'neutral');
  });

  it('demand (F11, F24): plain words; Version column; Actions only for finance approvers; the author reads why', async () => {
    actAs('manager_approver', 'user-reza');
    const { unmount } = open('/finance?tab=demand');
    const row = (await screen.findByTestId('demand-row')).closest('tr') as HTMLElement;
    expect(row).toHaveTextContent('Sold out: lost output is a lost sale');
    expect(within(row).getByTestId('version-state')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).toBeNull();
    unmount();
    actAs('finance_approver', 'user-darya');
    open('/finance?tab=demand');
    await screen.findByTestId('demand-row');
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
    expect(screen.getByTestId('demand-approve')).toBeDisabled();
    expect(screen.getByText('You authored this: another approver must approve it (separation of duties).')).toBeInTheDocument();
  });

  it('phone (ruling 18): the policy list stacks', async () => {
    narrow();
    open('/finance');
    const [row] = await screen.findAllByTestId('policy-row');
    expect(row.closest('[data-testid="policy-stacked"]')).not.toBeNull();
    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
  });

  it('policy page (owner 14 Dec 2026): "Loss accounting & valuation › Policy version 2", the dropdown and actions top right, three bento fact cards (no FX)', async () => {
    open('/finance/policies/pol-2');
    await screen.findByRole('heading', { level: 1, name: 'Policy version 2' });
    const header = pageHeader();
    expect(within(header).getByTestId('page-parent')).toHaveAttribute('href', '/finance?tab=policies');
    expect(within(header).getByTestId('page-parent')).toHaveTextContent('Loss accounting & valuation');
    await waitFor(() => expect((within(header).getByRole('combobox', { name: 'Version' }) as HTMLSelectElement).selectedOptions[0].textContent).toBe('Version 2 · Approved'));
    expect(within(header).queryByTestId('policy-status')).toBeNull();
    expect(within(header).getByTestId('in-force')).toHaveAttribute('data-tone', 'success');
    expect(within(header).getByTestId('policy-copy')).toBeInTheDocument();
    const version = screen.getByTestId('policy-detail');
    expect(within(version).getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Views and currency', 'Economic view', 'Record']);
    expect(version).toHaveTextContent('Default valuation view');
    expect(version).toHaveTextContent('18 Oct 2026 15:40 · Kamran');
  });

  it('policy approve (F16): the author sees "Approve…" disabled with the reason beside it', async () => {
    actAs('finance_approver', 'user-darya');
    open('/finance/policies/pol-3');
    await screen.findByRole('heading', { level: 1, name: 'Policy version 3' });
    expect(within(pageHeader()).getByTestId('policy-approve-start')).toBeDisabled();
    expect(within(pageHeader()).getByText('You authored this: another approver must approve it (separation of duties).')).toBeInTheDocument();
  });

  it('policy form (owner 14 Dec 2026): "Loss accounting & valuation › New policy version"; a step form Valuation view · Economic view · Start · Review; 32 px selects', async () => {
    open('/finance/policies/new');
    expect(await screen.findByRole('heading', { level: 1, name: 'New policy version' })).toBeInTheDocument();
    expect(within(pageHeader()).getByTestId('page-parent')).toHaveTextContent('Loss accounting & valuation');
    const form = await screen.findByTestId('policy-steps');
    for (const step of ['Valuation view', 'Economic view', 'Start', 'Review']) expect(within(form).getAllByText(step).length).toBeGreaterThan(0);
    for (const id of ['defaultBasis', 'timeBasisRule']) expect(document.getElementById(id)).toHaveClass('h-8');
    expect(screen.getByLabelText('Default valuation view')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('policy-steps-next'));
    expect(document.getElementById('demandRule')).toHaveClass('h-8');
  });
});

/** Fix round 5 (UI review 55.1, 55.5–55.7, owner D28). */
describe('page 55 — fix round 5', () => {
  beforeEach(() => {
    actAs('manager_approver', 'user-reza');
    stubV2Fetch((call) => {
      if (call.method !== 'GET') return undefined;
      const path = call.url.pathname;
      if (path.endsWith('/valuation-policies/pol-1')) return jsonResponse(200, V1);
      if (path.endsWith('/valuation-policies')) return jsonResponse(200, listPage([V3, V2, V1]));
      if (path.endsWith('/demand-statuses')) return jsonResponse(200, listPage([DEMAND]));
      if (path.endsWith('/products')) return jsonResponse(200, listPage([{ id: 'p1', code: 'A', name: 'HDPE grade A' }]));
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('55.1: version 1, open as stored, reads where its use ends from the server and is not in force; only version 2 is', async () => {
    open('/finance');
    const rows = await screen.findAllByTestId('policy-row');
    const rowOf = (version: string) => rows.find((r) => r.getAttribute('data-version') === version)?.closest('tr') as HTMLElement;
    expect(rowOf('1')).toHaveTextContent('From the start – 17 Oct 06:00');
    expect(within(rowOf('1')).queryByTestId('in-force')).toBeNull();
    expect(within(rowOf('2')).getByTestId('in-force')).toBeInTheDocument();
    expect(screen.getAllByTestId('in-force')).toHaveLength(1);
  });

  it('55.1: the policy page’s Record group reads the same end', async () => {
    open('/finance/policies/pol-1');
    const version = await screen.findByTestId('policy-detail');
    expect(version).toHaveTextContent('From the start – 17 Oct 2026 06:00');
  });

  it('55.5 (owner D28): the two cards show their titles to a reader, the help still in the head', async () => {
    for (const [tab, title] of [['policies', 'Policy versions'], ['demand', 'Demand statuses']]) {
      const { unmount } = open(`/finance?tab=${tab}`);
      const heading = await screen.findByRole('heading', { level: 2, name: title });
      expect(heading).not.toHaveClass('sr-only');
      expect(within(headOf(heading.closest('section') as HTMLElement)).getByRole('button', { name: `About this card: ${title}` })).toBeInTheDocument();
      unmount();
    }
  });

  it('55.7: below 640 px the version dropdown stays in the header, with no summary button', async () => {
    narrow();
    open('/finance/policies/pol-1');
    await screen.findByRole('heading', { level: 1, name: 'Policy version 1' });
    await waitFor(() => expect(within(pageHeader()).getByRole('combobox', { name: 'Version' })).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /^Version\s1$/ })).toBeNull();
  });
});
