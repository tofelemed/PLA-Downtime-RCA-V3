import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { LossAccountingInForceView, LossAccountingVersionView } from '@/api/v2/types/loss-accounting';
import { actAs } from '@/test/acting-user';
import { errorBody } from '@/test/v2-fetch';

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
const COMPUTED = { lossBasis: 'computed', targetSource: 'plan', accountingProductId: null, stopsCrossCheck: true, identityTolerance: 0 } as const;
const DECLARED = { ...COMPUTED, lossBasis: 'declared', targetSource: 'declared' } as const;

const inForce = (policy: LossAccountingInForceView['policy']): LossAccountingInForceView => ({
  policyId: 'p1',
  version: 1,
  unitId: null,
  effectiveFrom: '2026-01-01T00:00:00.000Z',
  notes: null,
  policy,
  unit: null,
  anyDeclared: policy.lossBasis === 'declared',
});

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
  /** B3: the plant has no approved loss accounting version (422 POLICY_NOT_APPROVED) */
  let notApproved: boolean;
  /** review round 4: the versions read fails */
  let versionsFail: boolean;
  /** the versions listed before the proposed draft (the version in force, owner 14 Dec 2026) */
  let listed: LossAccountingVersionView[];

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
    notApproved = false;
    versionsFail = false;
    listed = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        const call = { method: init.method ?? 'GET', url: new URL(url), body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null };
        calls.push(call);
        if (call.method === 'POST' && call.url.pathname.endsWith('/loss-accounting/versions')) return json(201, DRAFT);
        if (call.url.pathname.endsWith('/products')) return json(200, { items: [{ id: PRODUCT_ID, code: 'HD5502', name: 'HDPE film', uom: 't', isActive: true }], nextCursor: null });
        if (call.url.pathname.endsWith('/units')) return json(200, { items: [{ id: UNIT_ID, name: 'Extruder1' }], nextCursor: null });
        if (call.url.pathname.endsWith('/loss-accounting') && notApproved) {
          return json(422, errorBody('POLICY_NOT_APPROVED', 'Loss accounting is not configured: no approved version is in force.', { kind: 'loss_accounting', unitId: null }));
        }
        if (call.url.pathname.endsWith('/loss-accounting')) return json(200, current);
        if (versionsFail && call.url.pathname.endsWith('/loss-accounting/versions')) return json(500, errorBody('INTERNAL', 'failed'));
        return json(200, { items: [{ ...DRAFT, policy: { ...DRAFT.policy, identityTolerance: tolerance } }, ...listed], nextCursor: null });
      }),
    );
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin', 'user-1');
  });

  /** Owner 14 Dec 2026: the proposal is a step form — Loss basis → Effective from → Review → Send for approval. */
  const next = () => fireEvent.click(screen.getByTestId('loss-steps-next'));
  const sendFromStart = () => {
    next();
    next();
    fireEvent.click(screen.getByTestId('loss-steps-submit'));
  };

  it('shows the version in force as facts in plain words, without grain or accounting unit; a reader’s Propose change is closed with the reason (page 62 ruling 7, P4; owner 14 Dec 2026)', async () => {
    actAs('viewer', 'viewer-1');
    renderCard();
    const facts = await screen.findByTestId('loss-in-force');
    for (const text of ['Declared by the OT production loss event', 'OT planned figure']) expect(facts).toHaveTextContent(text);
    for (const text of ['Accounting period', 'Accounting unit', 'Daily accounting']) expect(facts).not.toHaveTextContent(text);
    expect(screen.getByTestId('loss-change')).toBeDisabled();
  });

  it('shows only the rules; the version is one badge in the head with when and who on hover, "All versions" a grey head button (owner 14 Dec 2026)', async () => {
    current = { ...inForce(DECLARED), effectiveFrom: '2026-12-08T13:18:00.000Z' };
    listed = [{ ...DRAFT, id: 'p1', version: 1, state: 'approved', inForce: true, approvedBy: 'user-1', approvedAt: '2026-12-08T13:18:00.000Z', selfDecided: true }];
    actAs('SuperAdmin', 'user-1');
    renderCard();
    expect(await screen.findByTestId('loss-in-force')).not.toHaveTextContent('Version');
    const badge = await screen.findByTestId('loss-version-badge');
    await waitFor(() => expect(badge).toHaveTextContent('v1 · Signed off'));
    screen.getByRole('button', { name: /^v1 · Signed off/ }).focus();
    const lines = [...(await screen.findByRole('tooltip')).querySelectorAll('p')].map((line) => line.textContent?.replace(/\s/g, ' '));
    expect(lines[0]).toBe('In force since 8 Dec 16:48');
    expect(lines[1]).toMatch(/^Approved by .+ · 8 Dec 16:48$/);
    expect(lines[2]).toBe('Self-approved by a SuperAdmin');
    expect(screen.getByTestId('loss-versions-toggle')).toHaveTextContent('All versions');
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

  it('shows a computed policy as its basis', async () => {
    current = inForce(COMPUTED);
    actAs('viewer', 'viewer-1');
    renderCard();
    await waitFor(() => expect(screen.getByTestId('loss-in-force')).toHaveTextContent('Computed from measurements and stops'));
    expect(screen.getByTestId('loss-in-force')).not.toHaveTextContent('Target');
  });

  it('the change has no Day start, Grain or Accounting unit field and sends none (Task 1.5, P4)', async () => {
    current = inForce(COMPUTED);
    actAs('production_accountant', 'author-1');
    renderCard();
    fireEvent.click(await screen.findByTestId('loss-change'));
    const panel = await screen.findByRole('dialog');
    expect(within(panel).queryByLabelText('Day start')).toBeNull();
    for (const id of ['loss-day-start', 'loss-grain', 'loss-unit']) expect(within(panel).queryByTestId(id)).toBeNull();
    sendFromStart();
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    const body = calls.find((c) => c.method === 'POST')?.body as Record<string, unknown>;
    for (const key of ['dayStart', 'grain', 'accountingUnitId']) expect(body).not.toHaveProperty(key);
  });

  it('a writer drafts a declared version; the POST carries exactly the DTO keys', async () => {
    current = inForce(COMPUTED);
    actAs('production_accountant', 'author-1');
    renderCard();
    fireEvent.click(await screen.findByTestId('loss-change'));
    const panel = await screen.findByRole('dialog');
    expect(within(panel).queryByTestId('loss-product')).toBeNull();
    fireEvent.change(within(panel).getByTestId('loss-basis'), { target: { value: 'declared' } });
    expect(within(panel).getByText('Accounting product')).toHaveAttribute('title', expect.stringMatching(/no plan covers the day/));
    await waitFor(() => expect(within(panel).getByTestId('loss-product').querySelectorAll('option')).toHaveLength(2));
    fireEvent.change(within(panel).getByTestId('loss-product'), { target: { value: PRODUCT_ID } });
    next();
    next();
    await waitFor(() => expect(screen.getByTestId('loss-review')).toHaveTextContent('HDPE film'));
    fireEvent.click(screen.getByTestId('loss-steps-submit'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      lossBasis: 'declared', targetSource: 'declared', accountingProductId: PRODUCT_ID, stopsCrossCheck: true, identityTolerance: 0,
    });
  });

  it('a past effective date needs its reason and is sent as effectiveFrom with backdateReason', async () => {
    actAs('production_accountant', 'author-1');
    renderCard();
    fireEvent.click(await screen.findByTestId('loss-change'));
    next();
    const commissioning = await screen.findByTestId('loss-commissioning');
    fireEvent.change(within(commissioning).getByLabelText('Effective from (commissioning only) date'), { target: { value: '2026-10-01' } });
    next();
    expect(await screen.findByText('Give the reason for backdating')).toBeInTheDocument();
    expect(screen.queryByTestId('loss-review')).toBeNull();
    fireEvent.change(within(commissioning).getByLabelText(/Reason for backdating/), { target: { value: 'unit in service since start-up' } });
    next();
    expect(screen.getByTestId('loss-review')).toHaveTextContent('unit in service since start-up');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    fireEvent.click(screen.getByTestId('loss-steps-submit'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ backdateReason: 'unit in service since start-up' });
  });

  it('an approver decides on the approval page: "Review and decide ↗" replaces Approve and Reject… (UI review 62.8, owner D28)', async () => {
    actAs('manager_approver', 'checker-1');
    renderCard();
    const version = within(await screen.findByTestId('loss-proposed')).getByTestId('loss-version');
    expect(screen.getByTestId('loss-change')).toBeDisabled();
    expect(version).toHaveTextContent('Proposed');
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
    // owner 14 Dec 2026: the card's one action is "Propose change" at the end of its head
    expect(screen.getByTestId('loss-change')).toHaveTextContent('Propose change');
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
    await waitFor(() => expect(screen.getByTestId('loss-in-force')).toHaveTextContent('Computed from measurements and stops'));
    expect(screen.getByTestId('loss-in-force')).not.toHaveTextContent('Identity tolerance');
    expect(screen.getByTestId('loss-in-force')).not.toHaveTextContent('Stops cross-check');
  });

  // B3 (owner 10 Dec 2026): with no approved version the card still shows the proposed draft, the versions and Change…
  it('no approved version yet: the proposed draft with its decision, Versions and Change… — no error, no link back to this page', async () => {
    notApproved = true;
    actAs('SuperAdmin', 'user-1');
    renderCard();
    expect(await screen.findByTestId('loss-not-approved')).toHaveAccessibleName(/No approved version yet/);
    const proposed = await screen.findByTestId('loss-proposed');
    expect(within(proposed).getByText('Version 2')).toBeInTheDocument();
    expect(screen.getByTestId('loss-version-badge')).toHaveTextContent('v2 · Awaiting approval');
    // a super administrator may decide their own draft; the two-person rule applies to everyone else
    expect(within(proposed).getByRole('link', { name: /Review and decide/ })).toBeInTheDocument();
    expect(screen.getByTestId('loss-change')).toBeInTheDocument();
    expect(screen.getByTestId('loss-versions-toggle')).toBeInTheDocument();
    expect(screen.queryByTestId('plant-rule-link')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('no approved version yet: Change… starts from the proposed draft', async () => {
    notApproved = true;
    actAs('production_accountant', 'author-1');
    renderCard();
    fireEvent.click(await screen.findByTestId('loss-change'));
    await screen.findByRole('dialog');
    sendFromStart();
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ lossBasis: 'declared', targetSource: 'declared' });
    expect(await screen.findByTestId('step-result-success')).toHaveTextContent('Version 2 sent for approval');
  });

  it('no approved version yet and the versions fail to load: the error state with Retry, never the seed default (review round 4)', async () => {
    notApproved = true;
    versionsFail = true;
    actAs('production_accountant', 'author-1');
    renderCard();
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.queryByTestId('loss-change')).toBeNull();
    expect(screen.queryByTestId('loss-proposed')).toBeNull();
    versionsFail = false;
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
    expect(await screen.findByTestId('loss-change')).toBeInTheDocument();
  });

  it('no approved version yet: a reader sees the draft without a decision and Propose change closed', async () => {
    notApproved = true;
    actAs('viewer', 'viewer-1');
    renderCard();
    const proposed = await screen.findByTestId('loss-proposed');
    expect(within(proposed).queryByRole('link', { name: /Review and decide/ })).toBeNull();
    expect(screen.getByTestId('loss-change')).toBeDisabled();
  });

});
