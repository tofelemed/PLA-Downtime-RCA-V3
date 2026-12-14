import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { PolicyCurrentView, PolicyVersionView } from '@/api/v2/types/plant-policies';
import type { MicroStopPolicyView, TransitionAllowanceView } from '@/api/v2/types/reliability';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { StopPolicyPage } = await import('./stop-policy-page');

const MICRO: MicroStopPolicyView = {
  id: 'p1', unitId: null, version: 4, microStopSeconds: 60, microStopSecondsByAssetClass: { Bagger: 120 },
  tripReasonCodes: ['ELEC-MTR'], effectiveFrom: '2026-10-14T00:00:00.000Z', notes: null,
  requestedEffectiveFrom: null, backdateReason: null,
};
const ALLOWANCE: TransitionAllowanceView = { id: 'p1', unitId: null, version: 4, transitionAllowanceInPlan: 'planned', effectiveFrom: MICRO.effectiveFrom, notes: null };

const STOP = { id: 'p1', unitId: null, version: 4, effectiveFrom: MICRO.effectiveFrom, notes: null, deriveFromState: true, debounceSeconds: 5, restartConfirmSeconds: 10, duplicateToleranceSeconds: 120, autoMergeDuplicates: true, incidentWindowSeconds: 120 };

function reply(call: V2Call) {
  if (call.url.pathname.endsWith('/stop-event-policies/current')) return jsonResponse(200, STOP);
  if (call.url.pathname.endsWith('/stop-event-policies')) return jsonResponse(201, { ...STOP, ...(call.body ?? {}), version: 5 });
  if (call.url.pathname.endsWith('/micro-stop-policies/current')) return jsonResponse(200, MICRO);
  if (call.url.pathname.endsWith('/transition-allowance-policies/current')) return jsonResponse(200, ALLOWANCE);
  if (call.method === 'POST' && call.url.pathname.endsWith('/transition-allowance-policies')) {
    return jsonResponse(403, errorBody('TENANT_SCOPE_REQUIRED', 'This change is not limited to your units; a tenant-wide grant is required'));
  }
  if (call.method === 'POST') return jsonResponse(201, { ...MICRO, version: 5 });
  return undefined;
}

const OEE_BODY = { plannedStopsInsideScheduleReduceAvailability: true, derateComponent: 'performance', overlapAllocation: 'first_out', microStopSeconds: 60 };
const oeeVersion = (over: Partial<PolicyVersionView> = {}): PolicyVersionView => ({
  id: 'p1', kind: 'oee_policy', unitId: null, version: 4, state: 'approved', signedOff: true, body: OEE_BODY, effectiveFrom: MICRO.effectiveFrom,
  effectiveTo: null, requestedEffectiveFrom: null, backdateReason: null, basedOnId: null, notes: null, createdBy: null, approvedBy: 'maryam-1', approvedAt: MICRO.effectiveFrom,
  approvedByService: null, rejectedBy: null, rejectedAt: null, rejectionReason: null, selfDecided: false, ...over,
});
/** reza's micro-stop draft of 90 s, prepared from version 4 (C02) */
const MICRO_DRAFT = oeeVersion({ id: 'p5', version: 5, state: 'proposed', signedOff: false, basedOnId: 'p1', createdBy: 'reza-1', approvedBy: null, approvedAt: null, body: { ...OEE_BODY, microStopSeconds: 90 } });

/** The OEE rule versions of the plant: version 4 in force and the drafts prepared from it. */
function plantRuleReply(call: V2Call, drafts: readonly PolicyVersionView[]) {
  const current: PolicyCurrentView = { kind: 'oee_policy', unitId: null, inForce: oeeVersion(), drafts: [...drafts] };
  if (call.url.pathname.endsWith('/policy-versions/current')) return jsonResponse(200, current);
  if (call.url.pathname.endsWith('/policy-versions')) return jsonResponse(200, listPage([...drafts]));
  return undefined;
}

/** "Propose" at the end of the card head opens the step dialog of a new version. */
const openEditor = (section: string) => fireEvent.click(screen.getByRole('button', { name: `Propose new version of ${section}` }));
/** Next in the open step dialog. */
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/master-data/stop-policy']}>
        <StopPolicyPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Stop and plan policy page (SME D6, engine 2.5.6)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('QA M1 / M7: a seeded plant default reads "in force from the start" with a plain note, never 1970 or D04', async () => {
    const EPOCH = '1970-01-01T00:00:00.000Z';
    const SEED = 'Seeded on first use from the D04 / D05 / D06 / D13 default (DECISIONS.md, 2026-10-07); change by a new version.';
    stubV2Fetch((call) => {
      if (call.url.pathname.endsWith('/stop-event-policies/current')) return jsonResponse(200, { ...STOP, version: 1, effectiveFrom: EPOCH, notes: SEED });
      if (call.url.pathname.endsWith('/micro-stop-policies/current')) return jsonResponse(200, { ...MICRO, version: 1, effectiveFrom: EPOCH, notes: SEED });
      if (call.url.pathname.endsWith('/transition-allowance-policies/current')) return jsonResponse(200, { ...ALLOWANCE, version: 1, effectiveFrom: EPOCH });
      return reply(call);
    });
    actAs('manager_approver');
    renderPage();
    // page 51 ruling 8: the version is said once, in its card; the seed note's sentence goes
    const facts = await screen.findByTestId('policy-version-facts');
    expect(facts).toHaveTextContent('Version1');
    expect(facts).toHaveTextContent('Appliesplant-wide');
    expect(facts).toHaveTextContent('In forceFrom the start');
    expect(screen.queryByTestId('policy-note')).toBeNull();
    expect(screen.queryByText(/Built-in default; change it by recording a new version\./)).toBeNull();
    await screen.findByTestId('transition-allowance');
    await screen.findByTestId('stop-engine-current');
    expect(document.body).not.toHaveTextContent('1970');
    expect(document.body).not.toHaveTextContent('D04');
  });

  it('QA M4: a role without analysis access (an operator, page 51 Ask 51.2) gets the standard "No access" page with the page title', () => {
    actAs('operator');
    renderPage();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByText('No access')).toBeInTheDocument();
    expect(screen.getByText(/Your roles in this plant do not include/)).toBeInTheDocument();
    expect(document.title).not.toBe('');
  });

  it('M3: a plant without approved OEE rules says "not configured" once, with no Retry, and the three cards stay away (owner N4)', async () => {
    const notConfigured = errorBody('POLICY_NOT_APPROVED', 'OEE rules is not configured: no approved version is in force.', { kind: 'oee_policy', unitId: null });
    stubV2Fetch((call) => (call.url.pathname.endsWith('/current') && !call.url.pathname.includes('/policy-versions') ? jsonResponse(422, notConfigured) : plantRuleReply(call, [])));
    actAs('manager_approver');
    renderPage();
    await waitFor(() => expect(screen.getAllByText('Plant rule not configured')).toHaveLength(1));
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.getByTestId('plant-rule-link')).toHaveAttribute('href', '/setup/loss-accounting#plant-rule-oee_policy');
    expect(screen.queryByTestId('stop-engine-current')).toBeNull();
    expect(screen.queryByTestId('transition-allowance')).toBeNull();
  });

  it('shows the plant settings in force and sends a micro-stop version carrying the class thresholds for approval (C02)', async () => {
    let drafts: PolicyVersionView[] = [];
    const calls = stubV2Fetch((call) => {
      if (call.method === 'POST' && call.url.pathname.endsWith('/micro-stop-policies')) {
        drafts = [MICRO_DRAFT];
        return jsonResponse(201, { ...MICRO, id: 'p5', version: 5, microStopSeconds: 90, state: 'proposed', approvedAt: null });
      }
      return plantRuleReply(call, drafts) ?? reply(call);
    });
    actAs('manager_approver', 'reza-1');
    renderPage();
    expect(await screen.findByTestId('policy-version-facts')).toHaveTextContent('In forceSince');
    expect(await screen.findByTestId('micro-stop-current')).toHaveTextContent('ELEC-MTR');
    // the form is closed until asked for
    expect(screen.queryByLabelText(/Micro-stop threshold/)).toBeNull();
    openEditor('Micro-stops and trips');
    const panel = await screen.findByRole('dialog', { name: 'Micro-stops and trips: new version' });
    expect(panel).toHaveTextContent('A draft until a second manager approver approves it');
    fireEvent.change(within(panel).getByLabelText(/Micro-stop threshold/), { target: { value: '90' } });
    next();
    next();
    next();
    expect(within(panel).getByTestId('micro-stop-review')).toHaveTextContent('Threshold');
    fireEvent.click(screen.getByRole('button', { name: 'Send new version for approval' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    const post = calls.find((c) => c.method === 'POST');
    expect(post?.url.pathname).toBe('/api/v2/micro-stop-policies');
    expect(post?.body).toEqual({ microStopSeconds: 90, microStopSecondsByAssetClass: { Bagger: 120 }, tripReasonCodes: ['ELEC-MTR'] });
    expect(post?.headers.get('Idempotency-Key')).toBeTruthy();
    const success = await screen.findByTestId('step-result-success');
    expect(within(success).getByText('Sent for approval — a second person approves it before it applies')).toBeInTheDocument();
    expect(within(success).getByText(/^Micro-stop settings version 5 applies plant-wide once a second person approves it\./)).toBeInTheDocument();
    fireEvent.click(within(success).getByRole('button', { name: 'Close' }));
    // the draft waits above the cards, and its author cannot approve it
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Micro-stops and trips: new version' })).toBeNull());
    expect(await screen.findByText('Version 5 — awaiting approval')).toBeInTheDocument();
    expect(screen.getByTestId('policy-waiting')).toHaveTextContent('Waiting for a second person');
    expect(screen.queryByTestId('policy-approve')).toBeNull();
  });

  it('a second manager approver sees Approve on the pending micro-stop version (C02)', async () => {
    stubV2Fetch((call) => plantRuleReply(call, [MICRO_DRAFT]) ?? reply(call));
    actAs('manager_approver', 'reza2-1');
    renderPage();
    expect(await screen.findByText('Version 5 — awaiting approval')).toBeInTheDocument();
    expect(await screen.findByTestId('policy-approve')).toBeInTheDocument();
    expect(screen.queryByTestId('policy-waiting')).toBeNull();
  });

  it('5.1: a stored planned version shows as the old setting, the form posts loss only and shows what the server refuses', async () => {
    const calls = stubV2Fetch(reply);
    actAs('manager_approver');
    renderPage();
    const summary = await screen.findByTestId('transition-allowance');
    expect(summary).toHaveTextContent('Deducted in the plan (old setting)');
    expect(summary).not.toHaveTextContent('Count the allowance against the plan');
    openEditor('Grade-change allowance');
    const form = await screen.findByTestId('transition-allowance-form');
    expect(within(form).queryByText('Plans already allow for standard grade changes')).toBeNull();
    expect(within(form).getByText('Count the allowance against the plan')).toBeInTheDocument();
    expect(within(form).queryByText(/Periods already calculated keep the version/)).toBeNull();
    next();
    const record = screen.getByRole('button', { name: 'Send for approval' });
    expect(record).toBeEnabled();
    fireEvent.click(record);
    // the failure screen: the server's reason in words, the way back to the form
    expect(await screen.findByText('A plant-wide policy needs an approver for the whole plant')).toBeInTheDocument();
    const posts = calls.filter((c) => c.method === 'POST' && c.url.pathname.endsWith('/transition-allowance-policies'));
    expect(posts.map((c) => c.body)).toEqual([{ transitionAllowanceInPlan: 'loss' }]);
    expect(within(screen.getByTestId('step-result-error')).getByTestId('save-failure-alert')).toBeInTheDocument();
    expect(screen.getByText(/Choose one of your units, or ask a plant-level approver/)).toBeInTheDocument();
    expect(screen.queryByText('Choose a plant first')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to the form' }));
    expect(screen.getByLabelText(/Count the allowance against the plan/)).toBeChecked();
    // closing the dialog drops the refusal: it opens again from the version in force
    fireEvent.keyDown(screen.getByTestId('transition-allowance-form'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('transition-allowance-form')).toBeNull());
    openEditor('Grade-change allowance');
    expect(await screen.findByTestId('transition-allowance-form')).toBeInTheDocument();
    expect(screen.queryByTestId('save-failure-alert')).toBeNull();
    expect(screen.getByLabelText(/Count the allowance against the plan/)).toBeChecked();
  });

  it('5.1: when loss is already in force, Next says why it is disabled', async () => {
    stubV2Fetch((call) =>
      call.url.pathname.endsWith('/transition-allowance-policies/current') ? jsonResponse(200, { ...ALLOWANCE, transitionAllowanceInPlan: 'loss' }) : reply(call),
    );
    actAs('manager_approver');
    renderPage();
    const summary = await screen.findByTestId('transition-allowance');
    expect(summary).toHaveTextContent('Count the allowance against the plan');
    openEditor('Grade-change allowance');
    await screen.findByTestId('transition-allowance-form');
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByText('Grade changes already count against the plan.')).toBeInTheDocument();
  });

  it('validates whole seconds, sends only the declared stop-engine fields for approval and keeps the version in force (C02)', async () => {
    const calls = stubV2Fetch((call) => {
      if (call.method === 'POST' && call.url.pathname.endsWith('/stop-event-policies')) {
        return jsonResponse(201, { ...STOP, ...(call.body ?? {}), id: 'p5', version: 5, state: 'proposed', approvedAt: null });
      }
      return reply(call);
    });
    actAs('SuperAdmin');
    renderPage();
    await screen.findByTestId('stop-engine-current');
    openEditor('Stop detection');
    const debounce = await screen.findByLabelText('Stop debounce (seconds)');
    fireEvent.change(debounce, { target: { value: '-1' } });
    expect(screen.getByText('Whole seconds from 0 to 86400')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.change(debounce, { target: { value: '8' } });
    next();
    next();
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'faster debounce' } });
    next();
    expect(screen.getByTestId('stop-engine-review')).toHaveTextContent('Notesfaster debounce');
    fireEvent.click(screen.getByRole('button', { name: 'Send stop detection settings for approval' }));
    const success = await screen.findByTestId('step-result-success');
    expect(within(success).getByText('Sent for approval — a second person approves it before it applies')).toBeInTheDocument();
    expect(within(success).getByText('Stop detection version 5 applies plant-wide once a second person approves it. Periods already calculated keep the version they used.')).toBeInTheDocument();
    // no foot links (owner: no "Next: …")
    expect(within(success).queryByRole('link')).toBeNull();
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ deriveFromState: true, debounceSeconds: 8, restartConfirmSeconds: 10, duplicateToleranceSeconds: 120, autoMergeDuplicates: true, incidentWindowSeconds: 120, notes: 'faster debounce' });
    // the next dialog starts from the version in force: the draft is not in force until approved
    fireEvent.click(within(success).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByTestId('step-result-success')).toBeNull());
    openEditor('Stop detection');
    expect(await screen.findByLabelText('Stop debounce (seconds)')).toHaveValue(5);
    expect(screen.queryByText('Sent for approval — a second person approves it before it applies')).toBeNull();
    expect(screen.queryByTestId('save-failure-alert')).toBeNull();
  });

  it('sends a commissioning backdate with its reason and lists the calculated periods the server refuses it over', async () => {
    const overlap = {
      ...errorBody('BACKDATE_OVERLAPS_CALCULATION', 'effectiveFrom overlaps 1 calculated period(s)'),
      details: { total: 1, periods: [{ periodId: 'pp1', unitId: 'u1', unitName: 'Extruder 1', localDate: '2026-10-02', shiftName: 'Day', utcStart: '2026-10-02T02:30:00.000Z', utcEnd: '2026-10-02T10:30:00.000Z' }] },
    };
    const calls = stubV2Fetch((call) => (call.method === 'POST' && call.url.pathname.endsWith('/stop-event-policies') ? jsonResponse(409, overlap) : reply(call)));
    actAs('SuperAdmin');
    renderPage();
    await screen.findByTestId('stop-engine-current');
    openEditor('Stop detection');
    await screen.findByLabelText('Stop debounce (seconds)');
    next();
    next();
    const commissioning = screen.getByTestId('stop-engine-commissioning');
    expect(commissioning).toHaveTextContent('Only while commissioning');
    fireEvent.change(within(commissioning).getByLabelText('Effective from (commissioning only) date'), { target: { value: '2026-10-01' } });
    // a backdate without its reason closes Next with the field's own message
    expect(await within(commissioning).findByText('Give the reason for backdating')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.change(within(commissioning).getByLabelText(/Reason for backdating/), { target: { value: ' meter commissioned 1 Oct ' } });
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Send backdated stop detection settings for approval' }));
    expect(await screen.findByText('Figures were already calculated in this range')).toBeInTheDocument();
    expect(screen.getByTestId('save-failure-alert')).toHaveFocus();
    expect(screen.getByTestId('backdate-overlap')).toHaveTextContent('Extruder 1 · 2026-10-02 · Day');
    // "Back to the form" opens the step of the refused backdate, the input kept
    fireEvent.click(screen.getByRole('button', { name: 'Back to the form' }));
    expect(within(screen.getByTestId('stop-engine-commissioning')).getByLabelText(/Reason for backdating/)).toHaveValue(' meter commissioned 1 Oct ');
    const body = calls.find((c) => c.method === 'POST')?.body;
    expect(body).toMatchObject({ backdateReason: 'meter commissioned 1 Oct' });
    expect(typeof body?.effectiveFrom).toBe('string');
  });

  it('a reader sees the settings without any way to record a version', async () => {
    stubV2Fetch(reply);
    actAs('master_data_admin');
    renderPage();
    expect(await screen.findByTestId('transition-allowance')).toBeInTheDocument();
    expect(await screen.findByTestId('stop-engine-current')).toBeInTheDocument();
    expect(screen.getByTestId('micro-stop-current')).toBeInTheDocument();
    // "Propose" stays, closed, with the reason on hover (owner 13 Dec 2026)
    await waitFor(() => expect(screen.getAllByRole('button', { name: /^Propose new version of/ })).toHaveLength(3));
    for (const button of screen.getAllByRole('button', { name: /^Propose new version of/ })) expect(button).toBeDisabled();
    expect(screen.getAllByText('Manager approvers record new versions.')).toHaveLength(3);
    // the preview is a tool for everyone, once a unit is chosen
    expect(screen.getByTestId('preview-derived-stops')).toBeDisabled();
  });
});

// Owner 14 Dec 2026: framed setting cards with "?" at the head's end; step dialogs with Cancel first
describe('Stop and plan policy cleanup', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('the title is the entry with its tabs; four framed cards titled h2 with "?" each; the preview folds into Stop detection', async () => {
    stubV2Fetch(reply);
    actAs('manager_approver');
    renderPage();
    await screen.findByTestId('stop-engine-current');
    expect(screen.getByRole('heading', { level: 1, name: 'Production rules' })).toBeInTheDocument();
    expect(screen.queryByText(/Settings that decide how short stops/)).toBeNull();
    expect(screen.queryByText('Existing derived events keep their recorded settings.')).toBeNull();
    for (const title of ['Policy version', 'Stop detection', 'Micro-stops and trips', 'Grade-change allowance']) {
      expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: `About this card: ${title}` })).toBeInTheDocument();
    }
    expect(screen.queryByRole('heading', { name: 'State engine preview' })).toBeNull();
    expect(screen.getByText('Choose a unit first.')).toBeInTheDocument();
  });

  it('the grade-change choice in force keeps its title; its explanation is in the card help, not beside the value', async () => {
    stubV2Fetch(reply);
    renderPage();
    const summary = await screen.findByTestId('transition-allowance');
    expect(summary).toHaveTextContent('Deducted in the plan (old setting)');
    expect(summary).not.toHaveTextContent('A version recorded before');
    expect(within(summary).queryByRole('button')).toBeNull();
  });

  it.each(['Stop detection', 'Micro-stops and trips', 'Grade-change allowance'])('%s: the step dialog has no ⓘ, Cancel before Next, Cancel and Esc close it', async (section) => {
    stubV2Fetch(reply);
    actAs('manager_approver');
    renderPage();
    await screen.findByTestId('transition-allowance');
    await waitFor(() => expect(screen.getByRole('button', { name: `Propose new version of ${section}` })).toBeInTheDocument());
    openEditor(section);
    const panel = await screen.findByRole('dialog', { name: `${section}: new version` });
    expect(within(panel).queryByRole('button', { name: 'About new versions' })).toBeNull();
    expect(within(panel).queryByText('Saving records a new version. Periods already calculated keep the version they used.')).toBeNull();
    const names = within(panel).getAllByRole('button').map((button) => button.textContent?.trim() ?? '');
    const primary = names.indexOf('Next');
    expect(names.indexOf('Cancel')).toBeGreaterThan(-1);
    expect(names.indexOf('Cancel')).toBeLessThan(primary);
    fireEvent.click(within(panel).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: `${section}: new version` })).toBeNull());
    openEditor(section);
    fireEvent.keyDown(await screen.findByRole('dialog', { name: `${section}: new version` }), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: `${section}: new version` })).toBeNull());
  });
});

describe('Derived stop preview dialog', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('opens for a chosen unit with days picked from calendars (no typed or native dates), and closes on Esc', async () => {
    stubV2Fetch(reply);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/master-data/stop-policy?unitId=u1']}>
          <StopPolicyPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const open = await screen.findByTestId('preview-derived-stops');
    expect(open).toBeEnabled();
    fireEvent.click(open);
    const panel = await screen.findByRole('dialog', { name: 'Preview derived stops' });
    expect(within(panel).queryByRole('button', { name: 'About the state engine preview' })).toBeNull();
    expect(panel.querySelector('input')).toBeNull();
    expect(within(panel).getByTestId('preview-from')).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Preview derived stops and slowdowns' })).toBeInTheDocument();
    fireEvent.keyDown(panel, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Preview derived stops' })).toBeNull());
  });
});
