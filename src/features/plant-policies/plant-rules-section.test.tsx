import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { PlantPolicyKind, PolicyCurrentView, PolicyVersionView } from '@/api/v2/types/plant-policies';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const { PlantRulesSection } = await import('./plant-rules-section');
const { ACCOUNTING_RULES, CLOSE_RULES } = await import('./model/policy-kinds');

/** The backend defaults (`monthCloseDefault()`, `RECONCILIATION_SLA_DEFAULT` …); month close with its legacy keys. */
const BODIES: Readonly<Record<PlantPolicyKind, Record<string, unknown>>> = {
  month_close: {
    quantitiesCloseWorkingDay: 3,
    financeSignOffWorkingDay: 5,
    blockOnOpenProposals: true,
    requireCertifiedDays: true,
    materiality: { enabled: false, thresholds: {}, reviewerRoles: ['production_accountant'] },
    weekendDays: [4, 5],
    financialCalendar: 'persian',
  },
  reconciliation_sla: {
    submitWithinHours: 12,
    approveWithinHours: 24,
    resubmitWithinHours: 12,
    escalations: [{ afterHours: 48, role: 'production_accountant' }],
    rejectionEscalationCount: 3,
    rejectionEscalationRole: 'production_accountant',
  },
  coverage_gate: { requiredCoverageRatio: 1, allowProportionalEstimate: true, countApprovedSubstitutionsAsAccepted: true },
  reconciliation_tolerance: { mode: 'zero', value: 0, epsilon: 0.000001, allowUnaccountedClassification: false, unaccountedTargetOfShortfall: 0.02 },
  oee_policy: { plannedStopsInsideScheduleReduceAvailability: true, derateComponent: 'performance', overlapAllocation: 'first_out', microStopSeconds: 60 },
  rca_policy: { durationThresholdSeconds: 7200, lostQuantityShareOfDailyPlan: 0.01, repeatCount: 3, repeatWindowDays: 30, autoCreate: 'recommend' },
  work_reminders: { dueLeadDays: 2, overdueEscalateDays: 7, uncodedAgeHours: 4, uncodedEscalateHours: 24, longStopHours: 2, longStopEscalateHours: 8 },
};

const version = (kind: PlantPolicyKind, over: Partial<PolicyVersionView> = {}): PolicyVersionView => ({
  id: `${kind}-1`, kind, unitId: null, version: 1, state: 'approved', signedOff: false, body: BODIES[kind], effectiveFrom: '1970-01-01T00:00:00.000Z',
  effectiveTo: null, requestedEffectiveFrom: null, backdateReason: null, basedOnId: null, notes: null, createdBy: null, approvedBy: null, approvedAt: null,
  approvedByService: null, rejectedBy: null, rejectedAt: null, rejectionReason: null, selfDecided: false, ...over,
});

const MC_DRAFT = version('month_close', { id: 'mc-2', version: 2, state: 'proposed', basedOnId: 'month_close-1', createdBy: 'sara-1', effectiveFrom: '2026-11-30T07:12:00.000Z', body: { ...BODIES.month_close, quantitiesCloseWorkingDay: 4 } });
const USERS = [{ id: 'sara-1', name: 'Sara' }, { id: 'reza-1', name: 'Reza' }, { id: 'admin-1', name: 'Admin' }];

/** The version badge's hover lines (owner 14 Dec 2026), shown on keyboard focus; the plant date's spaces read as plain ones. */
const badgeDetails = async (kind: PlantPolicyKind) => {
  within(card(kind)).getByRole('button', { name: /^v\d/ }).focus();
  return [...(await screen.findByRole('tooltip')).querySelectorAll('p')].map((line) => line.textContent?.replace(/\s/g, ' '));
};
/** Each "dt — dd" row of a fact list, as the card reads aloud. */
const factLines = (root: HTMLElement) => [...root.querySelectorAll('dt')].map((dt) => `${dt.textContent} — ${dt.nextElementSibling?.textContent ?? ''}`);
const card = (kind: PlantPolicyKind) => screen.getByTestId(`plant-rule-${kind}`);
/** Owner 14 Dec 2026: a rule proposal is a step form — Rule → Effective from → Review → Send for approval. */
const next = () => fireEvent.click(screen.getByTestId('policy-steps-next'));
const send = () => {
  next();
  next();
  fireEvent.click(screen.getByTestId('policy-steps-submit'));
};

describe('Plant settings: Plant rules (6.1c)', () => {
  let current: Record<PlantPolicyKind, PolicyCurrentView>;
  let calls: V2Call[];
  let approveReply: () => Response;
  /** unit-scoped drafts by kind: listed by `/policy-versions` (every scope), each read against its unit's version in force */
  let unitDrafts: Partial<Record<PlantPolicyKind, PolicyVersionView[]>>;

  const renderSection = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <MemoryRouter>
          <PlantRulesSection kinds={[...ACCOUNTING_RULES, ...CLOSE_RULES]} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

  const kindOf = (call: V2Call) => call.url.searchParams.get('kind') as PlantPolicyKind;

  function reply(call: V2Call): Response | undefined {
    const path = call.url.pathname;
    if (path.endsWith('/users/directory')) return jsonResponse(200, listPage(USERS));
    if (path.endsWith('/units')) return jsonResponse(200, listPage([{ id: 'unit-1', name: 'EX-01' }]));
    const unitId = call.url.searchParams.get('unitId');
    if (path.endsWith('/policy-versions/current') && unitId) {
      const drafts = (unitDrafts[kindOf(call)] ?? []).filter((draft) => draft.unitId === unitId);
      return jsonResponse(200, { kind: kindOf(call), unitId, inForce: version(kindOf(call), { id: `${kindOf(call)}-${unitId}`, unitId }), drafts });
    }
    if (path.endsWith('/policy-versions/current')) return jsonResponse(200, current[kindOf(call)]);
    if (path.endsWith('/policy-versions')) return jsonResponse(200, listPage([...current[kindOf(call)].drafts, ...(unitDrafts[kindOf(call)] ?? [])]));
    if (call.method === 'POST' && path.endsWith('/month-close-policies')) {
      const draft = { ...MC_DRAFT, body: call.body ?? {} };
      current.month_close = { ...current.month_close, drafts: [draft] };
      return jsonResponse(201, draft);
    }
    if (call.method === 'POST' && path.endsWith('/work-reminder-policies')) return jsonResponse(201, version('work_reminders', { id: 'wr-2', version: 2, state: 'proposed', body: call.body ?? {} }));
    if (call.method === 'POST' && path.endsWith('/approve')) return approveReply();
    return undefined;
  }

  beforeEach(() => {
    current = Object.fromEntries(
      (Object.keys(BODIES) as PlantPolicyKind[]).map((kind) => [kind, { kind, unitId: null, inForce: version(kind), drafts: [] }]),
    ) as Record<PlantPolicyKind, PolicyCurrentView>;
    unitDrafts = {};
    approveReply = () => {
      const approved = { ...MC_DRAFT, state: 'approved' as const, signedOff: true, approvedBy: 'reza-1', approvedAt: '2026-11-30T07:42:00.000Z' };
      current.month_close = { ...current.month_close, inForce: approved, drafts: [] };
      return jsonResponse(200, approved);
    };
    calls = stubV2Fetch(reply);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin', 'user-1');
  });

  describe('sara on Plant settings', () => {
    it('sees the six plant-rule cards; RCA triggers live on the RCA library (owner 14 Dec 2026)', async () => {
      actAs('production_accountant', 'sara-1');
      renderSection();
      for (const title of ['Month close', 'Reconciliation deadlines', 'Coverage gate', 'Tolerance and coding gates', 'OEE rules', 'Work reminders']) {
        expect(screen.getByRole('heading', { level: 3, name: title })).toBeInTheDocument();
      }
      expect(screen.queryByRole('heading', { name: 'RCA triggers' })).toBeNull();
    });

    it('Month close shows only its rules; the version is one badge, "v1 · Built-in default" when nobody signed it off (owner 14 Dec 2026)', async () => {
      actAs('production_accountant', 'sara-1');
      renderSection();
      const facts = await within(card('month_close')).findByTestId('policy-facts');
      const lines = factLines(facts).join('\n');
      expect(lines).toMatch(/Quantities close — working day 3/i);
      expect(lines).toMatch(/Finance sign-off — working day 5/i);
      expect(lines).not.toMatch(/Version|Approved by/);
      expect(within(card('month_close')).getByTestId('policy-version')).toHaveTextContent('v1 · Built-in default');
      expect(await badgeDetails('month_close')).toEqual(['In force from the start', 'Approved by System']);
    });
  });

  it('sara drafts month close: the POST carries exactly the editable keys, then she waits for a second person', async () => {
    actAs('production_accountant', 'sara-1');
    renderSection();
    fireEvent.click(await within(card('month_close')).findByTestId('policy-new-version'));
    const sheet = await screen.findByRole('dialog');
    fireEvent.change(within(sheet).getByTestId('policy-quantitiesCloseWorkingDay'), { target: { value: '4' } });
    next();
    next();
    expect(within(screen.getByTestId('policy-review')).getByText('Quantities close', { selector: 'dt' }).nextElementSibling).toHaveTextContent('Working day 4 · was Working day 3');
    fireEvent.click(screen.getByTestId('policy-steps-submit'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    const post = calls.find((c) => c.method === 'POST');
    expect(post?.url.pathname).toBe('/api/v2/month-close-policies');
    expect(post?.headers.get('Idempotency-Key')).toBeTruthy();
    expect(post?.body).toEqual({
      quantitiesCloseWorkingDay: 4,
      financeSignOffWorkingDay: 5,
      blockOnOpenProposals: true,
      requireCertifiedDays: true,
      materiality: { enabled: false, thresholds: {}, reviewerRoles: ['production_accountant'] },
    });
    const month = card('month_close');
    expect(await within(month).findByText('Version 2 — awaiting approval')).toBeInTheDocument();
    expect(within(month).getByTestId('policy-waiting')).toHaveTextContent('Waiting for a second person');
    expect(within(month).queryByTestId('policy-approve')).toBeNull();
    expect(await screen.findByTestId('step-result-success')).toHaveTextContent('Version 2 sent for approval');
  });

  it('reza approves sara’s draft: the POST carries an Idempotency-Key and the card reads "Signed off"', async () => {
    current.month_close.drafts = [MC_DRAFT];
    actAs('manager_approver', 'reza-1');
    renderSection();
    fireEvent.click(await within(card('month_close')).findByTestId('policy-approve'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    const post = calls.find((c) => c.method === 'POST');
    expect(post?.url.pathname).toBe('/api/v2/policy-versions/mc-2/approve');
    expect(post?.headers.get('Idempotency-Key')).toBeTruthy();
    await waitFor(() => expect(within(card('month_close')).getByTestId('policy-version')).toHaveTextContent('v2 · Signed off'));
    await waitFor(async () => expect(await badgeDetails('month_close')).toEqual(['In force since 30 Nov 10:42', 'Approved by Reza · 30 Nov 11:12']));
    expect(within(card('month_close')).queryByTestId('self-decision-badge')).toBeNull();
  });

  describe('refusals', () => {
    it('a 409 STALE_DRAFT answer says another version came into force', async () => {
      current.month_close.drafts = [MC_DRAFT];
      approveReply = () => jsonResponse(409, errorBody('STALE_DRAFT', 'The version this draft was prepared from is no longer in force'));
      actAs('manager_approver', 'reza-1');
      renderSection();
      fireEvent.click(await within(card('month_close')).findByTestId('policy-approve'));
      expect(await within(card('month_close')).findByText('Another version came into force after this draft was prepared. Draft again from it.')).toBeInTheDocument();
    });

    it('omid (operator) sees the facts; every "Propose change" is closed with its reason', async () => {
      actAs('operator', 'omid-1');
      renderSection();
      expect(await within(card('month_close')).findByTestId('policy-facts')).toBeInTheDocument();
      await waitFor(() => expect(screen.getAllByTestId('policy-facts')).toHaveLength(6));
      for (const button of screen.getAllByTestId('policy-new-version')) expect(button).toBeDisabled();
    });
  });

  describe('per-kind roles', () => {
    it('sara’s "Propose change" on OEE rules is closed with the writer roles', async () => {
      actAs('production_accountant', 'sara-1');
      renderSection();
      await within(card('oee_policy')).findByTestId('policy-facts');
      expect(within(card('oee_policy')).getByTestId('policy-new-version')).toBeDisabled();
      expect(within(card('oee_policy')).getByTestId('disabled-reason')).toHaveTextContent('Manager (approver)');
      expect(within(card('coverage_gate')).getByTestId('policy-new-version')).toBeEnabled();
    });

    it('Work reminders shows its timings; sara’s "Propose change" there is closed (writers: plant administrator and plant management)', async () => {
      actAs('production_accountant', 'sara-1');
      renderSection();
      const facts = await within(card('work_reminders')).findByTestId('policy-facts');
      const lines = factLines(facts).join('\n');
      expect(lines).toMatch(/Long stop — after 2 h, escalate after 8 h/i);
      expect(lines).toMatch(/Uncoded stop — after 4 h, escalate after 24 h/i);
      expect(lines).toMatch(/Due soon — 2 days before the due date/i);
      expect(within(card('work_reminders')).getByTestId('policy-new-version')).toBeDisabled();
    });

    it('reza drafts work reminders: the POST carries exactly the six timings; an escalation before its reminder is refused here', async () => {
      actAs('manager_approver', 'reza-1');
      renderSection();
      fireEvent.click(await within(card('work_reminders')).findByTestId('policy-new-version'));
      const sheet = await screen.findByRole('dialog');
      fireEvent.change(within(sheet).getByTestId('policy-longStopEscalateHours'), { target: { value: '2' } });
      next();
      expect(await within(sheet).findByText('Escalate after the first reminder')).toBeInTheDocument();
      expect(calls.some((c) => c.method === 'POST')).toBe(false);
      fireEvent.change(within(sheet).getByTestId('policy-longStopHours'), { target: { value: '3' } });
      fireEvent.change(within(sheet).getByTestId('policy-longStopEscalateHours'), { target: { value: '8' } });
      send();
      await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
      const post = calls.find((c) => c.method === 'POST');
      expect(post?.url.pathname).toBe('/api/v2/work-reminder-policies');
      expect(post?.body).toEqual({ dueLeadDays: 2, overdueEscalateDays: 7, uncodedAgeHours: 4, uncodedEscalateHours: 24, longStopHours: 3, longStopEscalateHours: 8 });
    });

    it('reza drafts OEE rules with the three core fields only', async () => {
      actAs('manager_approver', 'reza-1');
      renderSection();
      fireEvent.click(await within(card('oee_policy')).findByTestId('policy-new-version'));
      const form = await screen.findByTestId('policy-draft-form');
      for (const id of ['plannedStopsInsideScheduleReduceAvailability', 'derateComponent', 'overlapAllocation']) expect(within(form).getByTestId(`policy-${id}`)).toBeInTheDocument();
      expect(within(form).getAllByRole('combobox')).toHaveLength(2);
      expect(within(form).getAllByRole('switch')).toHaveLength(1);
    });

  });

  describe('SuperAdmin (N3 revised)', () => {
    it('admin sees Approve on its own draft, not "Waiting for a second person"', async () => {
      current.month_close.drafts = [{ ...MC_DRAFT, createdBy: 'admin-1' }];
      actAs('SuperAdmin', 'admin-1');
      renderSection();
      expect(await within(card('month_close')).findByTestId('policy-approve')).toBeInTheDocument();
      expect(within(card('month_close')).queryByTestId('policy-waiting')).toBeNull();
    });

    it('a self-approved version in force: "Approved by Admin" and one self-approval line on the badge’s hover, no paragraph (owner 14 Dec 2026)', async () => {
      current.month_close.inForce = version('month_close', { createdBy: 'admin-1', approvedBy: 'admin-1', approvedAt: '2026-11-30T07:12:00.000Z', signedOff: true, selfDecided: true });
      actAs('production_accountant', 'sara-1');
      renderSection();
      await waitFor(() => expect(within(card('month_close')).getByTestId('policy-version')).toHaveTextContent('v1 · Signed off'));
      await waitFor(async () => expect(await badgeDetails('month_close')).toEqual(['In force from the start', 'Approved by Admin · 30 Nov 10:42', 'Self-approved by a SuperAdmin']));
      expect(within(card('month_close')).queryByTestId('self-decision-badge')).toBeNull();
    });
  });

  it('a version approved by a migration reads "Approved by System (migration)" with "Built-in default" (N2)', async () => {
    current.month_close.inForce = version('month_close', { approvedBy: null, approvedByService: 'migration', approvedAt: '2026-11-29T00:00:00.000Z' });
    actAs('production_accountant', 'sara-1');
    renderSection();
    expect(await within(card('month_close')).findByTestId('policy-version')).toHaveTextContent('v1 · Built-in default');
    expect(await badgeDetails('month_close')).toEqual(['In force from the start', 'Approved by System (migration) · 29 Nov 03:30']);
  });

  it('a new plant: no version in force, the seeded template draft is listed and reza approves it (6.3a, N4)', async () => {
    const seeded = version('month_close', { id: 'mc-seed', state: 'proposed', createdBy: 'admin-1', effectiveFrom: '2026-12-07T08:00:00.000Z' });
    current.month_close = { kind: 'month_close', unitId: null, inForce: null, drafts: [seeded] };
    approveReply = () => {
      const approved = { ...seeded, state: 'approved' as const, signedOff: true, approvedBy: 'reza-1', approvedAt: '2026-12-07T09:00:00.000Z' };
      current.month_close = { ...current.month_close, inForce: approved, drafts: [] };
      return jsonResponse(200, approved);
    };
    actAs('manager_approver', 'reza-1');
    renderSection();
    const month = card('month_close');
    expect(await within(month).findByTestId('policy-not-in-force')).toHaveAccessibleName(/not configured/);
    expect(within(month).getByTestId('policy-pending')).toHaveTextContent('Version 1 — awaiting approval');
    expect(within(month).getByTestId('policy-version')).toHaveTextContent('v1 · Awaiting approval');
    expect(within(month).getByTestId('policy-new-version')).toBeDisabled();
    fireEvent.click(within(month).getByTestId('policy-approve'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url.pathname === '/api/v2/policy-versions/mc-seed/approve')).toBe(true));
    await waitFor(() => expect(within(card('month_close')).getByTestId('policy-version')).toHaveTextContent('v1 · Signed off'));
    expect(within(card('month_close')).queryByTestId('policy-not-in-force')).toBeNull();
  });

  it('M4 / M5: a unit’s adopted tolerance draft waits on the plant-wide card, named by its unit under an h4 (the card is an h3 in its group), and reza approves it', async () => {
    const adopted = version('reconciliation_tolerance', { id: 'tol-u2', unitId: 'unit-1', version: 2, state: 'proposed', basedOnId: 'reconciliation_tolerance-unit-1', createdBy: 'sara-1', effectiveFrom: '2026-12-07T08:00:00.000Z', body: { ...BODIES.reconciliation_tolerance, mode: 'absolute', value: 2 } });
    unitDrafts = { reconciliation_tolerance: [adopted] };
    actAs('manager_approver', 'reza-1');
    renderSection();
    const tolerance = card('reconciliation_tolerance');
    const list = await within(tolerance).findByTestId('policy-unit-pending-list');
    expect(await within(list).findByRole('heading', { level: 4, name: 'Version 2 for EX-01 — awaiting approval' })).toBeInTheDocument();
    expect(within(list).getByTestId('policy-pending')).toHaveAttribute('data-stale', 'false');
    fireEvent.click(within(list).getByTestId('policy-approve'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url.pathname === '/api/v2/policy-versions/tol-u2/approve')).toBe(true));
  });

  it('6.1c: the reject reason is 3–500 characters once trimmed, as the server checks; whitespace alone is refused', async () => {
    current.month_close.drafts = [MC_DRAFT];
    actAs('manager_approver', 'reza-1');
    renderSection();
    fireEvent.click(await within(card('month_close')).findByTestId('policy-reject'));
    const dialog = await screen.findByRole('alertdialog');
    const confirm = () => within(dialog).getByRole('button', { name: 'Reject version' });
    const type = (value: string) => fireEvent.change(within(dialog).getByTestId('wf-reason'), { target: { value } });
    type('   ');
    expect(confirm()).toBeDisabled();
    type(' ab ');
    expect(confirm()).toBeDisabled();
    expect(within(dialog).getByTestId('wf-reason-problem')).toHaveTextContent('Enter at least 3 characters.');
    type('x'.repeat(501));
    expect(confirm()).toBeDisabled();
    expect(within(dialog).getByTestId('wf-reason-problem')).toHaveTextContent('Use at most 500 characters (501 now).');
    type('  too early  ');
    expect(confirm()).toBeEnabled();
    expect(within(dialog).queryByTestId('wf-reason-problem')).toBeNull();
    fireEvent.click(confirm());
    await waitFor(() => expect(calls.find((c) => c.method === 'POST' && c.url.pathname.endsWith('/policy-versions/mc-2/reject'))?.body).toEqual({ reason: 'too early' }));
  });

  it('6.3a c3: a rule with no version and no draft offers New version prefilled from the contract template; nothing is written until it is sent', async () => {
    current.coverage_gate = { kind: 'coverage_gate', unitId: null, inForce: null, drafts: [] };
    current.work_reminders = { kind: 'work_reminders', unitId: null, inForce: null, drafts: [] };
    actAs('production_accountant', 'sara-1');
    renderSection();
    const coverage = card('coverage_gate');
    expect(await within(coverage).findByTestId('policy-not-in-force')).toHaveAccessibleName(/not configured/);
    expect(within(card('work_reminders')).getByTestId('policy-new-version')).toBeDisabled();
    fireEvent.click(within(coverage).getByTestId('policy-new-version'));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByTestId('policy-requiredCoveragePercent')).toHaveValue(100);
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    send();
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    const post = calls.find((c) => c.method === 'POST');
    expect(post?.url.pathname).toBe('/api/v2/coverage-gate-policies');
    expect(post?.body).toMatchObject({ requiredCoverageRatio: 1, allowProportionalEstimate: true, countApprovedSubstitutionsAsAccepted: true });
  });
});
