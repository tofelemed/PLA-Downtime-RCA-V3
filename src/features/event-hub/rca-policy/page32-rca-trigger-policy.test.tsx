import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import type { PolicyVersionView } from '@/api/v2/types/plant-policies';
import type { RcaPolicyVersion } from './rca-policy-api';
import { DEMO_V2, HDPE_V1, HDPE_V2, HDPE_V3, withoutMoney } from './rca-policy-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const { RcaPolicyPage } = await import('./rca-policy-page');
const { RcaTriggersRedirect } = await import('./rca-triggers-redirect');

const UNIT = { id: 'u1', code: 'EXT-1', name: 'HDPE Extruder 1', siteId: null };

let current: RcaPolicyVersion;
let versions: RcaPolicyVersion[];
let drafts: PolicyVersionView[];
/** a SuperAdmin approved its own draft of the version in force (the plant-rule view's `selfDecided`) */
let selfApproved: boolean;
let calls: V2Call[];

/** A plant-rule view of an RCA trigger version (`/policy-versions`). */
const ruleVersion = (policy: RcaPolicyVersion, over: Partial<PolicyVersionView> = {}): PolicyVersionView => ({
  id: policy.id, kind: 'rca_policy', unitId: policy.unitId, version: policy.version, state: policy.state, signedOff: policy.approvedBy !== null,
  body: { durationThresholdSeconds: policy.durationThresholdSeconds, repeatCount: policy.repeatCount, repeatWindowDays: policy.repeatWindowDays, autoCreate: policy.autoCreate },
  effectiveFrom: policy.effectiveFrom, effectiveTo: policy.effectiveTo, requestedEffectiveFrom: null, backdateReason: null, basedOnId: null, notes: policy.notes,
  createdBy: null, approvedBy: policy.approvedBy, approvedAt: policy.approvedAt, approvedByService: null, rejectedBy: null, rejectedAt: null, rejectionReason: null,
  selfDecided: false, ...over,
});
/** reza's version 3 as the server answers it: proposed, not in force until a second manager approves it (C02) */
const V3_DRAFT: RcaPolicyVersion = { ...HDPE_V3, state: 'proposed', approvedBy: null, approvedAt: null };

function plantRuleReply(path: string): Response | undefined {
  if (path.endsWith('/policy-versions/current')) return jsonResponse(200, { kind: 'rca_policy', unitId: null, inForce: ruleVersion(current, { selfDecided: selfApproved }), drafts });
  if (path.endsWith('/policy-versions')) return jsonResponse(200, listPage(drafts));
  return undefined;
}

function reply(call: V2Call): Response | undefined {
  const path = call.url.pathname;
  if (path.endsWith('/rca-policies/current')) return jsonResponse(200, current);
  if (path.endsWith('/rca-policies') && call.method === 'POST') {
    drafts = [ruleVersion(V3_DRAFT, { basedOnId: current.id, createdBy: 'u-reza' })];
    return jsonResponse(201, V3_DRAFT);
  }
  if (path.includes('/policy-versions')) return plantRuleReply(path);
  if (path.endsWith('/rca-policies')) return jsonResponse(200, listPage(versions));
  if (path.endsWith('/units')) return jsonResponse(200, listPage([UNIT]));
  if (path.endsWith('/users/directory')) return jsonResponse(200, listPage([{ id: 'u-reza', name: 'Reza', isActive: true }]));
  return undefined;
}

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}

const renderPage = (path = '/master-data/rca/triggers') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <RcaPolicyPage />
        <Where />
        <UnsavedChangesDialogHost />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const narrow = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
const where = () => screen.getByTestId('where').textContent ?? '';
const triggersCard = () => screen.findByRole('region', { name: 'Triggers' });
const rowsOf = (region: HTMLElement) => [...region.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]);
const form = () => screen.findByTestId('rca-policy-form');
const stepNow = () => screen.getByTestId('step-indicator').querySelector('[aria-current="step"]')?.textContent ?? '';
/** role queries are slow on the step form's large DOM: the footer buttons by their text */
const button = (text: string) => screen.queryByText(text, { selector: 'button' });
const next = () => fireEvent.click(button('Next') as HTMLElement);
/** Next until the review, then Send for approval. */
const sendFromHere = async () => {
  for (let guard = 0; guard < 6 && button('Next'); guard += 1) {
    expect(button('Next'), stepNow()).toBeEnabled();
    next();
  }
  fireEvent.click(button('Send for approval') as HTMLElement);
  await waitFor(() => expect(posts()).toHaveLength(1));
};
const posts = () => calls.filter((call) => call.method === 'POST');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-13T08:00:00.000Z'));
  actAs('manager_approver', 'u-reza');
  current = HDPE_V2;
  versions = [HDPE_V2, HDPE_V1];
  drafts = [];
  selfApproved = false;
  calls = stubV2Fetch(reply);
  // the form's checkboxes measure their hidden input (Radix), which jsdom cannot
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

describe('page 32 (owner 14 Dec 2026): header, version card and Propose', () => {
  it('In force: Configuration › RCA library with the library tabs; the version card holds the scope select "Applies to" and Version history', async () => {
    renderPage();
    await triggersCard();
    expect(screen.getByText('Configuration')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'RCA library' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'RCA triggers' })).toHaveAttribute('href', '/master-data/rca/triggers');
    expect(screen.getByRole('link', { name: 'RCA templates' })).toHaveAttribute('href', '/master-data/rca/templates');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'RCA trigger views' })).toBeNull();
    const card = screen.getByTestId('rca-policy-version-card');
    const scope = within(card).getByRole('combobox', { name: 'Applies to' }) as HTMLSelectElement;
    expect(scope.options[0].text).toBe('Whole plant');
    await waitFor(() => expect([...scope.options].map((option) => option.text)).toContain('HDPE Extruder 1'));
    expect(within(card).getByRole('link', { name: 'Version history' })).toHaveAttribute('href', '/master-data/rca/triggers?view=history');
    expect(rowsOf(card)).toEqual([
      ['Version', 'Version 2'],
      ['In force', 'Since 18 Oct 19:48'],
      ['Applies to', 'Whole plant'],
    ]);
    expect(within(card).queryByTestId('rca-policy-self-approved')).toBeNull();
  });

  it('a self-approved version in force: one "!" on the version card with its line on hover, no paragraph (owner 14 Dec 2026)', async () => {
    selfApproved = true;
    renderPage();
    await triggersCard();
    const card = screen.getByTestId('rca-policy-version-card');
    expect(await within(card).findByTestId('rca-policy-self-approved')).toHaveAccessibleName('Self-approved by a SuperAdmin');
    expect(card).not.toHaveTextContent(/Separation of duties|Self-approved/);
  });

  it('the old address /events/rca-triggers opens the page at its new place, keeping scope and view', async () => {
    render(
      <MemoryRouter initialEntries={['/events/rca-triggers?unit=u1&view=history']}>
        <Routes>
          <Route path="/events/rca-triggers" element={<RcaTriggersRedirect />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(where()).toBe('/master-data/rca/triggers?unit=u1&view=history'));
  });

  it('a manager approver gets one Propose per rule card, opening the new version at that card\'s step', async () => {
    renderPage('/master-data/rca/triggers?unit=u1');
    await triggersCard();
    const proposals = screen.getAllByRole('link', { name: /^Propose a change to / });
    expect(proposals.map((link) => [link.getAttribute('aria-label'), link.getAttribute('href')])).toEqual([
      ['Propose a change to Triggers', '/master-data/rca/triggers?unit=u1&view=new&step=triggers'],
      ['Propose a change to Effectiveness', '/master-data/rca/triggers?unit=u1&view=new&step=effectiveness'],
      ['Propose a change to 5-Why', '/master-data/rca/triggers?unit=u1&view=new&step=analysis'],
      ['Propose a change to FMEA', '/master-data/rca/triggers?unit=u1&view=new&step=analysis'],
      ['Propose a change to Methods per consequence class', '/master-data/rca/triggers?unit=u1&view=new&step=methods'],
    ]);
    for (const link of proposals) expect(link).toHaveTextContent('Propose');
  });

  it('a reader: each Propose is closed with its reason on hover, and ?view=new shows In force', async () => {
    actAs('reliability_engineer');
    renderPage('/master-data/rca/triggers?view=new');
    await triggersCard();
    expect(screen.queryByRole('link', { name: /^Propose a change/ })).toBeNull();
    const propose = screen.getByRole('button', { name: 'Propose a change to Triggers' });
    expect(propose).toBeDisabled();
    expect(propose).toHaveAccessibleDescription('Manager approvers change the RCA triggers.');
    expect(screen.queryByTestId('rca-policy-form')).toBeNull();
    expect(screen.queryByTestId('read-only-hint')).toBeNull();
  });

  it('a read-only role also sees the read-only badge in the header', async () => {
    actAs('viewer');
    renderPage();
    await triggersCard();
    expect(screen.getByTestId('read-only-hint')).toBeInTheDocument();
  });
});

describe('page 32: In force rule cards (rulings 4–9, Ask 2)', () => {
  it('the Triggers card: its help, one rule per row in the recommendation names', async () => {
    renderPage();
    const card = await triggersCard();
    expect(within(card).getByRole('button', { name: 'About this card: Triggers' })).toBeInTheDocument();
    expect(rowsOf(card)).toEqual([
      ['Long unplanned stop', 'An unplanned stop of 2 h or longer'],
      ['Large lost quantity', 'Approved lost quantity of one stop from 1 % of the unit’s daily plan'],
      ['Same failure repeating', '3 incidents of the same asset and failure mode within 30 days'],
      ['Bad-actor trigger', '8 h of same-mode unplanned downtime on one asset within 90 days'],
      ['High valued loss', 'Off'],
      ['Safety or critical consequence', 'Always, on an event marked Safety or Critical'],
      ['Critical assets', 'Criticality critical: the stop, quantity and bad-actor limits × 0.5'],
      ['When a trigger fires', 'Recommend an investigation'],
    ]);
    expect(card.textContent).not.toMatch(/no (duration|lost-quantity|cumulative) trigger|no money limit/);
    expect(document.body.textContent).not.toContain('Downtime adding up');
  });

  it('money gate: an operator gets no money row and no "no money limit"; a manager reads the limit', async () => {
    actAs('operator');
    current = withoutMoney(DEMO_V2);
    const { unmount } = renderPage();
    const card = await triggersCard();
    expect(within(card).queryByText('High valued loss')).toBeNull();
    expect(document.body.textContent).not.toContain('no money limit');
    unmount();
    actAs('manager_approver', 'u-reza');
    current = DEMO_V2;
    renderPage();
    expect(await screen.findByText('Approved value from 3,000 USD')).toBeInTheDocument();
  });

  it('Effectiveness, 5-Why, FMEA and Methods cards: label + value rows, the FMEA priority table and the methods table', async () => {
    renderPage();
    const effectiveness = await screen.findByRole('region', { name: 'Effectiveness' });
    expect(within(effectiveness).getByRole('button', { name: 'About this card: Effectiveness' })).toBeInTheDocument();
    expect(rowsOf(effectiveness)).toContainEqual(['Any repeat is not effective for', 'Major']);
    expect(rowsOf(effectiveness)).toContainEqual(['Minimum run hours after the action', '600 h']);
    expect(rowsOf(screen.getByRole('region', { name: '5-Why' }))).toContainEqual(['Minimum levels', '1']);
    const fmea = screen.getByRole('region', { name: 'FMEA' });
    const priority = within(fmea).getByRole('table', { name: 'FMEA priority rules' });
    expect(within(priority).getAllByRole('row').filter((row) => row.closest('tbody'))).toHaveLength(3);
    const methods = within(screen.getByRole('region', { name: 'Methods per consequence class' })).getByRole('table', { name: 'Methods by consequence class' });
    const significant = within(methods).getByRole('row', { name: /Significant/ });
    expect(significant).toHaveTextContent('Timeline + (Fishbone or Logic tree) + (5-Why or Fault tree)');
    expect(significant).toHaveTextContent('2');
    // P03 D12 (owner 15 Dec 2026): the evidence rule is one row under the methods table
    expect(rowsOf(screen.getByTestId('rca-policy-root-cause-evidence'))).toEqual([['Root cause without evidence', 'Blocks from Significant']]);
    expect(document.body.textContent).not.toMatch(/five_why|logic_tree/);
  });

  it('a unit without its own version: the version card says it follows the whole plant', async () => {
    renderPage('/master-data/rca/triggers?unit=u1');
    await triggersCard();
    await waitFor(() => expect(rowsOf(screen.getByTestId('rca-policy-version-card'))).toContainEqual(['Applies to', 'Whole plant (HDPE Extruder 1 has no version of its own)']));
  });

  it('phone: the methods table stacks with the column word "minimum team" (32.2)', async () => {
    narrow();
    renderPage();
    const card = await screen.findByRole('region', { name: 'Methods per consequence class' });
    expect(within(card).getByText('Significant · minimum team 2')).toBeInTheDocument();
    expect(within(card).queryByText('Significant · team 2')).toBeNull();
  });
});

describe('page 32: New version step form (rulings 10–15, Ask 4)', () => {
  it('RCA library › New trigger version with the scope badge; six steps; hints on hover; criticalities as text', async () => {
    renderPage('/master-data/rca/triggers?view=new');
    await form();
    expect(screen.getByRole('heading', { level: 1, name: 'New trigger version' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'RCA library' })).toHaveAttribute('href', '/master-data/rca/triggers');
    expect(screen.getAllByText('Whole plant').length).toBeGreaterThan(0);
    expect([...screen.getByTestId('step-indicator').querySelectorAll('li')].map((item) => item.textContent?.replace(/^\d+/, ''))).toEqual(['Triggers', 'Critical assets', 'Effectiveness', 'FMEA and 5-Why', 'Methods', 'Review']);
    expect(stepNow()).toContain('Triggers');
    expect(screen.getByLabelText('Bad-actor trigger: same-mode unplanned downtime (hours)')).toHaveAttribute('title', 'Unplanned downtime of one asset and failure mode, summed back over the window from each stop; empty = off.');
    next();
    expect(stepNow()).toContain('Critical assets');
    // UI review 32.8: the factor is named in words, no label ends in a lone "×"
    expect(screen.getByLabelText('Critical-asset threshold factor')).toHaveAttribute('title', '0.5 halves the duration, quantity and bad-actor thresholds.');
    for (const label of document.querySelectorAll('label')) expect(label.textContent?.trim()).not.toMatch(/×$/);
    expect(screen.getByLabelText('Critical asset criticalities')).not.toHaveAttribute('inputmode');
  });

  it('field messages: an out-of-range field says why and closes Next; the money limit is in USD, fixed, and sent', async () => {
    renderPage('/master-data/rca/triggers?view=new');
    await form();
    const days = document.querySelector('#rca-repeat-days') as HTMLInputElement;
    fireEvent.change(days, { target: { value: '0' } });
    expect(days).toHaveAttribute('aria-invalid', 'true');
    expect(days).toHaveAccessibleDescription('Enter a whole number of 1 or more');
    expect(button('Next')).toBeDisabled();
    expect(button('Next')).toHaveAccessibleDescription('Enter a whole number of 1 or more');
    fireEvent.change(days, { target: { value: '30' } });
    next();
    // USD only (owner decision 9): no currency to choose; the limit is sent in USD
    expect(screen.queryByLabelText('Money limit currency')).toBeNull();
    expect(screen.getByTestId('rca-cost-currency')).toHaveTextContent('Money limit currencyUSD');
    fireEvent.change(screen.getByLabelText('Money limit (approved value, optional)'), { target: { value: '10000' } });
    await sendFromHere();
    expect(posts()[0].body).toMatchObject({ costThreshold: 10000, costCurrency: 'USD' });
  });

  it('a card\'s Propose opens its step; the method picker groups by name, toggles are sent, no keys on screen', async () => {
    renderPage('/master-data/rca/triggers?view=new&step=methods');
    await form();
    await waitFor(() => expect(stepNow()).toContain('Methods'));
    const tier = screen.getByTestId('rca-tier-significant');
    const groups = within(tier).getAllByRole('group', { name: /^Significant group \d$/ });
    expect(groups).toHaveLength(3);
    expect(within(groups[0]).getByRole('button', { name: 'Timeline' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(groups[1]).getByRole('button', { name: 'FMEA' }));
    fireEvent.click(within(tier).getByRole('button', { name: 'Add a group' }));
    expect(within(tier).getAllByRole('group', { name: /^Significant group \d$/ })).toHaveLength(4);
    for (const field of document.querySelectorAll('input, textarea')) expect((field as HTMLInputElement).value).not.toMatch(/five_why|logic_tree|fault_tree/);
    const evidence = screen.getByLabelText('Root cause without evidence blocks acceptance from');
    expect(evidence).toHaveValue('significant');
    fireEvent.change(evidence, { target: { value: 'never' } });
    await sendFromHere();
    const sent = posts()[0].body as { investigation: Record<string, { methodGroups: string[][] }>; rootCauseEvidence: unknown };
    expect(sent.investigation.significant.methodGroups).toHaveLength(3);
    expect(sent.investigation.significant.methodGroups[1]).toContain('fmea');
    expect(sent.rootCauseEvidence).toEqual({ blockFrom: null });
  });

  it('the review shows the version as it will be sent and "Why this change (optional)" once', async () => {
    renderPage('/master-data/rca/triggers?view=new');
    await form();
    fireEvent.change(screen.getByLabelText('Long unplanned stop (minutes)'), { target: { value: '90' } });
    for (let guard = 0; guard < 6 && button('Next'); guard += 1) next();
    expect(stepNow()).toContain('Review');
    expect(rowsOf(await triggersCard())).toContainEqual(['Long unplanned stop', 'An unplanned stop of 1 h 30 min or longer']);
    expect(screen.queryByRole('link', { name: /^Propose a change/ })).toBeNull();
    expect(screen.getAllByText(/Why this change/)).toHaveLength(1);
    expect(screen.getByLabelText('Why this change (optional)').tagName).toBe('TEXTAREA');
  });

  it('leave guard: the parent link and Cancel ask before typed values are dropped; nothing typed, nothing asked', async () => {
    renderPage('/master-data/rca/triggers?view=new');
    await form();
    fireEvent.change(screen.getByLabelText('Long unplanned stop (minutes)'), { target: { value: '90' } });
    fireEvent.click(screen.getByRole('link', { name: 'RCA library' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Leave this page?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(where()).toBe('/master-data/rca/triggers?view=new');
    expect(screen.getByLabelText('Long unplanned stop (minutes)')).toHaveValue('90');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    const again = await screen.findByRole('alertdialog', { name: 'Leave this page?' });
    fireEvent.click(within(again).getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(where()).toBe('/master-data/rca/triggers?view=new');
  });

  it('Cancel with nothing typed goes back to In force without asking', async () => {
    renderPage('/master-data/rca/triggers?view=new');
    await form();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(where()).toBe('/master-data/rca/triggers'));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('after sending: the success screen; back on In force version 2 stays and version 3 awaits a second manager (C02)', async () => {
    renderPage('/master-data/rca/triggers?view=new');
    await form();
    await sendFromHere();
    const done = await screen.findByTestId('step-result-success');
    expect(done).toHaveAttribute('role', 'status');
    expect(done).toHaveTextContent('Version sent for approval');
    fireEvent.click(within(done).getByRole('link', { name: 'Back to RCA triggers' }));
    await waitFor(() => expect(where()).toBe('/master-data/rca/triggers'));
    expect(rowsOf(await screen.findByTestId('rca-policy-version-card'))).toContainEqual(['Version', 'Version 2']);
    expect(await screen.findByText('Version 3 — awaiting approval')).toBeInTheDocument();
    expect(screen.getByTestId('policy-waiting')).toHaveTextContent('Waiting for a second person');
    expect(screen.queryByTestId('policy-approve')).toBeNull();
  });

  it('a refusal shows the failure screen; Back to the form opens the step that holds the refused value', async () => {
    const refuse = (call: V2Call) =>
      call.method === 'POST' && call.url.pathname.endsWith('/rca-policies')
        ? jsonResponse(422, { code: 'VALIDATION_FAILED', message: 'Check the effectiveness rules.', correlationId: 'corr-1', retryable: false, fieldErrors: [{ field: 'effectiveness.minExposureHours', message: 'too low' }] })
        : reply(call);
    calls = stubV2Fetch(refuse);
    renderPage('/master-data/rca/triggers?view=new');
    await form();
    await sendFromHere();
    const failed = await screen.findByTestId('step-result-error');
    expect(failed).toHaveTextContent('The version was not sent');
    fireEvent.click(within(failed).getByRole('button', { name: 'Back to the form' }));
    await waitFor(() => expect(stepNow()).toContain('Effectiveness'));
  });

  it('a second manager approver sees Approve on the pending version 3 (C02)', async () => {
    drafts = [ruleVersion(V3_DRAFT, { basedOnId: HDPE_V2.id, createdBy: 'u-reza' })];
    actAs('manager_approver', 'u-maryam');
    renderPage();
    expect(await screen.findByText('Version 3 — awaiting approval')).toBeInTheDocument();
    expect(await screen.findByTestId('policy-approve')).toBeInTheDocument();
  });
});

describe('page 32: Version history (ruling 16, Ask 3)', () => {
  const bodyRows = () => screen.getAllByRole('row').filter((row) => row.closest('tbody'));

  it('RCA library › Trigger version history; one value per cell, short dates, "Not stated"; a row opens its version in full', async () => {
    renderPage('/master-data/rca/triggers?view=history');
    expect(screen.getByRole('heading', { level: 1, name: 'Trigger version history' })).toBeInTheDocument();
    const card = await screen.findByRole('region', { name: 'Versions' });
    const table = within(card).getByRole('table', { name: 'RCA trigger policy versions' });
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Version', 'From', 'Until', 'Set by', 'Why', 'When it fires']);
    await waitFor(() => expect(bodyRows()).toHaveLength(2));
    const [second, first] = bodyRows();
    expect(second).toHaveTextContent('18 Oct 19:48');
    expect(second).toHaveTextContent('In force');
    expect(second).toHaveTextContent('Not stated');
    await waitFor(() => expect(second).toHaveTextContent('Reza'));
    expect(first).toHaveTextContent('Built-in default');
    expect(first).toHaveTextContent('Default');
    fireEvent.click(first);
    await waitFor(() => expect(where()).toBe('/master-data/rca/triggers?view=history&version=1'));
    const opened = await screen.findByRole('region', { name: 'Version 1 · from the start – 18 Oct 19:48' });
    expect(within(opened).getByText('Long unplanned stop', { selector: 'dt' })).toBeInTheDocument();
    expect(within(opened).getByText('Minimum run hours after the action', { selector: 'dt' }).nextElementSibling).toHaveTextContent('720 h');
    expect(within(opened).queryByRole('link', { name: /^Propose/ })).toBeNull();
  });

  it('a version awaiting approval reads "Awaiting approval" for who set it and until when, never "Default" or "In force" (C02)', async () => {
    versions = [{ ...V3_DRAFT, notes: 'Shorter trigger after audit' }, HDPE_V2, HDPE_V1];
    renderPage('/master-data/rca/triggers?view=history');
    await waitFor(() => expect(bodyRows()).toHaveLength(3));
    const [draft] = bodyRows();
    expect(draft).toHaveTextContent('Awaiting approval');
    expect(draft).toHaveTextContent('Shorter trigger after audit');
    expect(draft).not.toHaveTextContent('Default');
    expect(draft).not.toHaveTextContent('In force');
  });

  it('an operator reads no money line in an opened version', async () => {
    actAs('operator');
    versions = [withoutMoney(DEMO_V2), withoutMoney(HDPE_V1)];
    renderPage('/master-data/rca/triggers?view=history&version=2');
    expect(await screen.findByTestId('rca-policy-opened')).not.toHaveTextContent('High valued loss');
  });

  it('phone: each version stacks, line 1 the version and when it was in force', async () => {
    narrow();
    renderPage('/master-data/rca/triggers?view=history');
    await waitFor(() => expect(bodyRows()).toHaveLength(2));
    expect(bodyRows()[0]).toHaveTextContent('Version 2 · in force since 18 Oct 19:48');
  });
});
