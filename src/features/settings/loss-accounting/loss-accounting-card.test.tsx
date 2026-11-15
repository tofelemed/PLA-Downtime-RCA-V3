import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { LossAccountingInForceView, LossAccountingVersionView } from '@/api/v2/types/loss-accounting';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const { LossAccountingCard } = await import('./loss-accounting-card');

interface Call {
  method: string;
  url: URL;
  body: Record<string, unknown> | null;
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const UNIT_ID = '6f1c1e0e-5b1f-4a4e-9f55-2d1d3c1b7a10';
const PRODUCT_ID = '9a3d6c1e-2b4f-4c5d-8e6f-7a8b9c0d1e2f';
const COMPUTED = { grain: 'shift', dayStart: '06:00', lossBasis: 'computed', targetSource: 'plan', accountingUnitId: null, accountingProductId: null, stopsCrossCheck: true, identityTolerance: 0 } as const;
const DECLARED = { ...COMPUTED, grain: 'day', dayStart: '00:00', lossBasis: 'declared', targetSource: 'declared', accountingUnitId: UNIT_ID } as const;

const inForce = (policy: LossAccountingInForceView['policy']): LossAccountingInForceView => ({ policyId: 'p1', version: 1, unitId: null, effectiveFrom: '2026-01-01T00:00:00.000Z', notes: null, policy });

const DRAFT: LossAccountingVersionView = {
  id: 'v2', version: 2, unitId: null, state: 'proposed', inForce: false, effectiveFrom: '2026-10-27T08:00:00.000Z', effectiveTo: null, basedOnId: 'p1',
  createdBy: 'author-1', createdAt: '2026-10-27T08:00:00.000Z', approvedBy: null, approvedAt: null, rejectedBy: null, rejectedAt: null, rejectionReason: null,
  selfDecided: false, notes: null, requestedEffectiveFrom: null, backdateReason: null, policy: DECLARED,
};

describe('Plant settings: Loss accounting card', () => {
  let calls: Call[];
  let current: LossAccountingInForceView;
  /** the proposed draft's identity tolerance (a draft that changes only it, UI review 62.8) */
  let tolerance: number;

  const renderCard = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <MemoryRouter>
          <LossAccountingCard />
        </MemoryRouter>
      </QueryClientProvider>,
    );

  beforeEach(() => {
    calls = [];
    current = inForce(DECLARED);
    tolerance = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        const call = { method: init.method ?? 'GET', url: new URL(url), body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null };
        calls.push(call);
        if (call.method === 'POST' && call.url.pathname.endsWith('/loss-accounting/versions')) return json(201, DRAFT);
        if (call.url.pathname.endsWith('/products')) return json(200, { items: [{ id: PRODUCT_ID, code: 'HD5502', name: 'HDPE film', uom: 't', isActive: true }], nextCursor: null });
        if (call.url.pathname.endsWith('/units')) return json(200, { items: [{ id: UNIT_ID, name: 'Extruder1' }], nextCursor: null });
        if (call.url.pathname.endsWith('/loss-accounting')) return json(200, current);
        return json(200, { items: [{ ...DRAFT, policy: { ...DRAFT.policy, identityTolerance: tolerance } }], nextCursor: null });
      }),
    );
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin', 'user-1');
  });

  it('shows the version in force as facts in plain words with the unit name; a reader has no Change… button (page 62 ruling 7)', async () => {
    actAs('viewer', 'viewer-1');
    renderCard();
    const facts = await screen.findByTestId('loss-in-force');
    for (const text of ['Daily accounting from 00:00', 'Declared by the OT production loss event', 'OT planned figure']) expect(facts).toHaveTextContent(text);
    await waitFor(() => expect(facts).toHaveTextContent('Extruder1'));
    expect(screen.queryByTestId('loss-change')).toBeNull();
  });

  it('names the accounting product in the summary once it is known', async () => {
    current = inForce({ ...DECLARED, accountingProductId: PRODUCT_ID });
    actAs('viewer', 'viewer-1');
    renderCard();
    await waitFor(() => expect(screen.getByTestId('loss-in-force')).toHaveTextContent('HDPE film'));
  });

  it('the identity tolerance accepts a value above 0', async () => {
    actAs('production_accountant', 'author-1');
    renderCard();
    fireEvent.click(await screen.findByTestId('loss-change'));
    const tolerance = await screen.findByTestId('loss-tolerance');
    fireEvent.change(tolerance, { target: { value: '0.5' } });
    expect(tolerance).toHaveValue(0.5);
    expect(tolerance).toHaveAttribute('min', '0');
    expect(Number(tolerance.getAttribute('max'))).toBeGreaterThan(0.5);
    expect((tolerance as HTMLInputElement).validity.valid).toBe(true);
  });

  it('shows a computed shift policy as its two facts', async () => {
    current = inForce(COMPUTED);
    actAs('viewer', 'viewer-1');
    renderCard();
    await waitFor(() => expect(screen.getByTestId('loss-in-force')).toHaveTextContent('Shift accounting'));
    expect(screen.getByTestId('loss-in-force')).toHaveTextContent('Computed from measurements and stops');
    expect(screen.getByTestId('loss-in-force')).not.toHaveTextContent('Target');
  });

  it('X25: Day start is the 24-hour HH:MM entry; "0530" goes out as 05:30', async () => {
    current = inForce({ ...COMPUTED, grain: 'day' });
    actAs('production_accountant', 'author-1');
    renderCard();
    fireEvent.click(await screen.findByTestId('loss-change'));
    const panel = await screen.findByRole('dialog');
    const dayStart = within(panel).getByLabelText('Day start');
    expect(dayStart).toBe(within(panel).getByTestId('loss-day-start'));
    expect(dayStart).toHaveAttribute('type', 'text');
    expect(dayStart).toHaveAttribute('placeholder', 'HH:MM');
    expect(dayStart).toHaveValue('06:00');
    fireEvent.change(dayStart, { target: { value: '0530' } });
    expect(dayStart).toHaveValue('05:30');
    fireEvent.click(within(panel).getByTestId('loss-save'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ grain: 'day', dayStart: '05:30' });
  });

  it('a writer drafts a declared version for the accounting unit; the POST carries exactly the DTO keys', async () => {
    current = inForce(COMPUTED);
    actAs('production_accountant', 'author-1');
    renderCard();
    fireEvent.click(await screen.findByTestId('loss-change'));
    const panel = await screen.findByRole('dialog');
    expect(within(panel).queryByTestId('loss-unit')).toBeNull();
    expect(within(panel).queryByTestId('loss-product')).toBeNull();
    fireEvent.change(within(panel).getByTestId('loss-grain'), { target: { value: 'day' } });
    fireEvent.change(within(panel).getByTestId('loss-basis'), { target: { value: 'declared' } });
    fireEvent.click(within(panel).getByTestId('loss-save'));
    expect(await within(panel).findByText('Choose the unit the accounting is kept on')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await waitFor(() => expect(within(panel).getByTestId('loss-unit').querySelectorAll('option')).toHaveLength(2));
    fireEvent.change(within(panel).getByTestId('loss-unit'), { target: { value: UNIT_ID } });
    expect(within(panel).getByText(/no plan covers the day/)).toBeInTheDocument();
    await waitFor(() => expect(within(panel).getByTestId('loss-product').querySelectorAll('option')).toHaveLength(2));
    fireEvent.change(within(panel).getByTestId('loss-product'), { target: { value: PRODUCT_ID } });
    fireEvent.click(within(panel).getByTestId('loss-save'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      grain: 'day', dayStart: '00:00', lossBasis: 'declared', targetSource: 'declared', accountingUnitId: UNIT_ID, accountingProductId: PRODUCT_ID, stopsCrossCheck: true, identityTolerance: 0,
    });
  });

  it('a past effective date needs its reason and is sent as effectiveFrom with backdateReason', async () => {
    actAs('production_accountant', 'author-1');
    renderCard();
    fireEvent.click(await screen.findByTestId('loss-change'));
    const commissioning = await screen.findByTestId('loss-commissioning');
    fireEvent.change(within(commissioning).getByLabelText('Effective from (commissioning only) date'), { target: { value: '2026-10-01' } });
    fireEvent.click(screen.getByTestId('loss-save'));
    expect(await screen.findByText('Give the reason for backdating')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    fireEvent.change(within(commissioning).getByLabelText(/Reason for backdating/), { target: { value: 'unit in service since start-up' } });
    fireEvent.click(screen.getByTestId('loss-save'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ backdateReason: 'unit in service since start-up' });
  });

  it('an approver decides on the approval page: "Review and decide ↗" replaces Approve and Reject… (UI review 62.8, owner D28)', async () => {
    actAs('manager_approver', 'checker-1');
    renderCard();
    expect(screen.queryByTestId('loss-change')).toBeNull();
    const version = within(await screen.findByTestId('loss-proposed')).getByTestId('loss-version');
    expect(version).toHaveTextContent('Waiting for approval');
    expect(within(version).getByTestId('review-and-decide')).toHaveAttribute('href', '/approvals/loss-accounting/v2');
    expect(within(version).queryByTestId('loss-approve')).toBeNull();
    expect(within(version).queryByTestId('loss-reject')).toBeNull();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('a proposed version that changes only the identity tolerance shows the link and no Approve (UI review 62.8)', async () => {
    tolerance = 0.5;
    actAs('production_accountant', 'checker-2');
    renderCard();
    const proposed = await screen.findByTestId('loss-proposed');
    expect(within(proposed).getByRole('link', { name: /Review and decide/ })).toBeInTheDocument();
    expect(within(proposed).queryByRole('button', { name: /Approve/ })).toBeNull();
    // UI review 62.9: with no Approve on the card, Change… stays the one primary
    const primaries = screen.getAllByRole('button').filter((button) => button.className.includes('bg-primary'));
    expect(primaries.map((button) => button.textContent)).toEqual(['Change…']);
  });

  it('the author is sent to the approval page too; a writer who cannot approve sees no decision', async () => {
    actAs('production_accountant', 'author-1');
    const view = renderCard();
    expect(within(await screen.findByTestId('loss-proposed')).getByTestId('review-and-decide')).toBeInTheDocument();
    view.unmount();
    actAs('integration_admin', 'integration-1');
    renderCard();
    await screen.findByTestId('loss-proposed');
    expect(screen.queryByTestId('review-and-decide')).toBeNull();
    expect(screen.queryByTestId('loss-approve')).toBeNull();
  });

  it('a declared plant lists the identity tolerance and the stops cross-check among its facts (UI review 62.8)', async () => {
    current = inForce({ ...DECLARED, identityTolerance: 0.25, stopsCrossCheck: false });
    actAs('viewer', 'viewer-1');
    renderCard();
    const facts = await screen.findByTestId('loss-in-force');
    expect(within(facts).getByText('Identity tolerance (t)', { selector: 'dt' }).nextElementSibling).toHaveTextContent('0.25');
    expect(within(facts).getByText('Stops cross-check', { selector: 'dt' }).nextElementSibling).toHaveTextContent('Off');
  });

  it('a computed plant leaves the declared-only settings out', async () => {
    current = inForce(COMPUTED);
    actAs('viewer', 'viewer-1');
    renderCard();
    await waitFor(() => expect(screen.getByTestId('loss-in-force')).toHaveTextContent('Shift accounting'));
    expect(screen.getByTestId('loss-in-force')).not.toHaveTextContent('Identity tolerance');
    expect(screen.getByTestId('loss-in-force')).not.toHaveTextContent('Stops cross-check');
  });
});
