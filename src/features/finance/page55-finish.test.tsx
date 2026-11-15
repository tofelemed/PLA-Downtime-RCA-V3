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
const { FxRateDetailPage } = await import('./fx/fx-rate-detail-page');

/** Test data only: HDPE-TRAIN's two policy versions as the proposal describes them (names illustrative). */
const BODY = { defaultBasis: 'economic_impact', timeBasisRule: 'exclusive', fxPolicy: 'snapshot', fxRateType: 'economic', fxDateRule: 'event_date', demandRule: 'demand_constrained_only' };
const V2 = {
  id: 'pol-2', version: 2, approved: true, inForce: true, reportingCurrencies: ['IRR', 'USD'], body: BODY, effectiveFrom: '2026-10-17T02:30:00.000Z', effectiveTo: null,
  createdBy: 'user-darya', approvedBy: 'user-kamran', approvedAt: '2026-10-18T12:10:00.000Z', selfDecided: false, notes: null, backdateReason: null, restateApproved: false,
};
// UI review 55.1: as stored, version 1's window stays open; the server's `validUntil` says where its use ends
const V1 = { ...V2, id: 'pol-1', version: 1, inForce: false, effectiveFrom: '1970-01-01T00:00:00.000Z', effectiveTo: null, validUntil: '2026-10-17T02:30:00.000Z', createdBy: null, approvedBy: null, approvedAt: null };
const V3 = { ...V2, id: 'pol-3', version: 3, approved: false, inForce: false, approvedBy: null, approvedAt: null, effectiveFrom: '2026-11-01T02:30:00.000Z' };
const FX = {
  id: 'fx-1', version: 1, state: 'approved', inForce: true, rateType: 'economic', fromCurrency: 'USD', toCurrency: 'IRR', rate: '600000', source: null, provisional: false,
  effectiveFrom: '2026-09-30T20:30:00.000Z', effectiveTo: null, createdBy: 'user-darya', approvedBy: 'user-kamran', approvedAt: '2026-10-18T12:29:00.000Z', selfDecided: false, rowVersion: 1,
};
const FX_DRAFT = { ...FX, id: 'fx-2', version: 2, state: 'draft', inForce: false, approvedBy: null, approvedAt: null, source: 'CBI fixing' };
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
          <Route path="/finance/fx/:fxId" element={<FxRateDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const card = (name: string) => screen.getByRole('heading', { level: 2, name }).closest('section') as HTMLElement;
const headOf = (section: HTMLElement) => within(section).getByTestId('section-head');

describe('page 55 — the layout items left out (owner D24)', () => {
  beforeEach(() => {
    actAs('finance_maintainer', 'user-darya');
    stubV2Fetch((call) => {
      if (call.method !== 'GET') return undefined;
      const path = call.url.pathname;
      if (path.endsWith('/valuation-policies/pol-2')) return jsonResponse(200, V2);
      if (path.endsWith('/valuation-policies/pol-3')) return jsonResponse(200, V3);
      if (path.endsWith('/valuation-policies')) return jsonResponse(200, listPage([V3, V2, V1]));
      if (path.endsWith('/fx-rates/fx-1')) return jsonResponse(200, FX);
      if (path.endsWith('/fx-rates/fx-2')) return jsonResponse(200, FX_DRAFT);
      if (path.endsWith('/fx-rates')) return jsonResponse(200, listPage([FX]));
      if (path.endsWith('/demand-statuses')) return jsonResponse(200, listPage([DEMAND]));
      if (path.endsWith('/products')) return jsonResponse(200, listPage([{ id: 'p1', code: 'A', name: 'HDPE grade A' }]));
      if (path.endsWith('/impact-codes')) return jsonResponse(200, listPage([]));
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: eyebrow and title only; the add button and the help in the Policy versions card head (F4, F25); foot strip', async () => {
    open('/finance');
    const header = (await screen.findByRole('heading', { level: 1, name: 'Valuation' })).closest('header') as HTMLElement;
    expect(within(header).queryByTestId('recalculation-notice')).toBeNull();
    expect(within(header).queryByTestId('policy-new')).toBeNull();
    const head = headOf(await waitFor(() => card('Policy versions')));
    expect(within(head).getByTestId('policy-new')).toBeInTheDocument();
    fireEvent.click(within(head).getByRole('button', { name: 'About this card: Policy versions' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Approving revalues the periods it covers');
    expect(screen.getByTestId('finance-foot')).toHaveTextContent('Next: Exchange rates');
  });

  // UI review 51.4: "In force" takes the status badge's place on the version in force; others keep their status
  it('policy columns (F6–F8): Version with the status badge, or "In force" in its place · Valid short · Default valuation view · "IRR and USD" · Author', async () => {
    open('/finance');
    const rows = await screen.findAllByTestId('policy-row');
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Version', 'Valid', 'Default valuation view', 'Reporting currencies', 'Author']);
    const v2 = rows.find((r) => r.getAttribute('data-version') === '2')?.closest('tr') as HTMLElement;
    expect(within(v2).queryByTestId('policy-status')).toBeNull();
    expect(within(v2).getByTestId('in-force')).toHaveAttribute('data-state', 'approved');
    expect(v2).not.toHaveTextContent('Approved');
    expect(v2).toHaveTextContent('17 Oct 06:00 – open-ended');
    expect(v2).toHaveTextContent('IRR and USD');
    const v1 = rows.find((r) => r.getAttribute('data-version') === '1')?.closest('tr') as HTMLElement;
    expect(v1).toHaveTextContent('From the start – 17 Oct 06:00');
    expect(v1).toHaveTextContent('System');
    expect(within(rows.find((r) => r.getAttribute('data-version') === '3')?.closest('tr') as HTMLElement).getByTestId('policy-status')).toHaveAttribute('data-tone', 'neutral');
  });

  it('exchange rates (F9, F10): the scope band; the version cell with "In force" in place of its state; the rate in tabular figures; "Not stated"', async () => {
    open('/finance?tab=fx');
    const band = await screen.findByRole('group', { name: 'Exchange rates scope' });
    expect((within(band).getByRole('combobox', { name: 'Currencies' }) as HTMLSelectElement).selectedOptions[0].textContent).toBe('All currency pairs');
    expect((within(band).getByRole('combobox', { name: 'State' }) as HTMLSelectElement).selectedOptions[0].textContent).toBe('All states');
    const row = (await screen.findByTestId('fx-row')).closest('tr') as HTMLElement;
    expect(within(row).queryByTestId('version-state')).toBeNull();
    expect(within(row).getByTestId('in-force')).toHaveAttribute('data-state', 'approved');
    expect(within(row).getByTestId('fx-rate')).not.toHaveClass('font-mono');
    expect(row).toHaveTextContent('1 Oct 00:00 – open-ended');
    expect(row).toHaveTextContent('Not stated');
    expect(within(headOf(card('Exchange rates'))).getByTestId('fx-new')).toBeInTheDocument();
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

  it('phone (ruling 18): the policy list stacks; the exchange-rate band is one summary button', async () => {
    narrow();
    const { unmount } = open('/finance');
    const [row] = await screen.findAllByTestId('policy-row');
    expect(row.closest('[data-testid="policy-stacked"]')).not.toBeNull();
    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
    unmount();
    open('/finance?tab=fx');
    expect(await screen.findByRole('button', { name: /All currency pairs · All states/ })).toBeInTheDocument();
  });

  it('policy page (F12–F14): eyebrow and "Valuation policy"; the version band; the card with "In force" and four fact groups', async () => {
    open('/finance/policies/pol-2');
    const heading = await screen.findByRole('heading', { level: 1, name: 'Valuation policy' });
    expect(within(heading.closest('header') as HTMLElement).getByText('Configuration')).toBeInTheDocument();
    const band = await screen.findByRole('group', { name: 'Valuation policy' });
    await waitFor(() => expect((within(band).getByRole('combobox', { name: 'Version' }) as HTMLSelectElement).selectedOptions[0].textContent).toBe('Version 2 · Approved'));
    expect(within(band).getByRole('link', { name: /All policy versions/ })).toHaveAttribute('href', '/finance?tab=policies');
    const version = card('Version 2');
    expect(within(version).queryByTestId('policy-status')).toBeNull();
    expect(within(version).getByTestId('in-force')).toHaveAttribute('data-tone', 'success');
    expect(within(version).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Views and currencies', 'Exchange rates', 'Economic view', 'Record']);
    expect(version).toHaveTextContent('Default valuation view');
    expect(version).toHaveTextContent('18 Oct 2026 15:40 · Kamran');
    expect(within(headOf(version)).getByTestId('policy-copy')).toBeInTheDocument();
  });

  it('policy approve (F16): the author sees "Approve…" disabled with the reason beside it', async () => {
    actAs('finance_approver', 'user-darya');
    open('/finance/policies/pol-3');
    const version = (await screen.findByRole('heading', { level: 2, name: 'Version 3' })).closest('section') as HTMLElement;
    expect(within(headOf(version)).getByTestId('policy-approve-start')).toBeDisabled();
    expect(within(headOf(version)).getByText('You authored this: another approver must approve it (separation of duties).')).toBeInTheDocument();
  });

  it('exchange-rate page (F18–F21): eyebrow; the rate selector; "Approve…" in the head; "Retire…" apart at the foot', async () => {
    actAs('finance_approver', 'user-kamran');
    open('/finance/fx/fx-2');
    expect(await screen.findByRole('heading', { level: 1, name: 'Exchange rate' })).toBeInTheDocument();
    const band = screen.getByRole('group', { name: 'Exchange rate' });
    const field = within(band).getByRole('combobox', { name: 'Exchange rate' }) as HTMLInputElement;
    await waitFor(() => expect(field.placeholder || field.value).toMatch(/USD → IRR · Version\s2 · Economic/));
    expect(within(band).getByRole('link', { name: /All exchange rates/ })).toHaveAttribute('href', '/finance?tab=fx');
    const version = card('Version 2');
    expect(within(headOf(version)).getByTestId('fx-approve')).toBeInTheDocument();
    expect(within(headOf(version)).queryByTestId('fx-retire')).toBeNull();
    expect(within(within(version).getByTestId('fx-retire-foot')).getByTestId('fx-retire')).toHaveTextContent('Retire…');
    expect(version).toHaveTextContent('CBI fixing');
    expect(within(version).getByText('Drafted by').nextElementSibling).toHaveTextContent('Darya');
  });

  it('policy form (F17): "New policy version"; the Details card with its titled parts; no framed group; 40 px selects', async () => {
    open('/finance/policies/new');
    expect(await screen.findByRole('heading', { level: 1, name: 'New policy version' })).toBeInTheDocument();
    const details = await waitFor(() => card('Details'));
    const parts = [...details.querySelectorAll('fieldset')].filter((f) => !f.parentElement?.closest('fieldset')).map((f) => f.querySelector('legend')?.textContent);
    expect(parts).toEqual(['Valuation view', 'Currencies', 'Exchange rates', 'Economic view', 'Start', 'Notes']);
    expect(details.querySelector('fieldset.rounded-md')).toBeNull();
    for (const id of ['defaultBasis', 'timeBasisRule', 'fxPolicy', 'fxRateType', 'fxDateRule', 'demandRule']) expect(document.getElementById(id)).toHaveClass('h-10');
    expect(screen.getByLabelText('Default valuation view')).toBeInTheDocument();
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
      if (path.endsWith('/fx-rates/fx-1')) return jsonResponse(200, FX);
      if (path.endsWith('/fx-rates')) return jsonResponse(200, listPage([FX]));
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
    const version = await waitFor(() => card('Version 1'));
    expect(version).toHaveTextContent('From the start – 17 Oct 2026 06:00');
  });

  it('55.5 (owner D28): the three cards show their titles to a reader, the help still last in the head', async () => {
    for (const [tab, title] of [['policies', 'Policy versions'], ['fx', 'Exchange rates'], ['demand', 'Demand statuses']]) {
      const { unmount } = open(`/finance?tab=${tab}`);
      const heading = await screen.findByRole('heading', { level: 2, name: title });
      expect(heading).not.toHaveClass('sr-only');
      expect(within(headOf(heading.closest('section') as HTMLElement)).getByRole('button', { name: `About this card: ${title}` })).toBeInTheDocument();
      unmount();
    }
  });

  it('55.6: "Retire…" on the exchange-rate page is the outline button apart at the foot; its confirmation stays destructive', async () => {
    actAs('finance_approver', 'user-kamran');
    open('/finance/fx/fx-1');
    const foot = await screen.findByTestId('fx-retire-foot');
    const retire = within(foot).getByTestId('fx-retire');
    expect(retire).toHaveTextContent('Retire…');
    expect(retire).toHaveAttribute('data-variant', 'outline');
    fireEvent.click(retire);
    expect(await screen.findByRole('button', { name: 'Retire rate' })).toBeInTheDocument();
  });

  it('55.7: below 640 px the one-control bands do not fold: the selector is in the band, with no summary button', async () => {
    narrow();
    const { unmount } = open('/finance/fx/fx-1');
    const band = await screen.findByRole('group', { name: 'Exchange rate' });
    expect(within(band).getByRole('combobox', { name: 'Exchange rate' })).toBeInTheDocument();
    expect(within(band).getByRole('link', { name: /All exchange rates/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /USD → IRR · Version/ })).toBeNull();
    unmount();
    open('/finance/policies/pol-1');
    const policyBand = await screen.findByRole('group', { name: 'Valuation policy' });
    await waitFor(() => expect(within(policyBand).getByRole('combobox', { name: 'Version' })).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /^Version\s1$/ })).toBeNull();
  });
});
