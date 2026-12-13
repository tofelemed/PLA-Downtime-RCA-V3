import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  if (path.endsWith('/policy-versions/current')) return jsonResponse(200, { kind: 'rca_policy', unitId: null, inForce: ruleVersion(current), drafts });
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
const formCard = () => screen.findByRole('region', { name: 'New version' });
const posts = () => calls.filter((call) => call.method === 'POST');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-13T08:00:00.000Z'));
  actAs('manager_approver', 'u-reza');
  current = HDPE_V2;
  versions = [HDPE_V2, HDPE_V1];
  drafts = [];
  calls = stubV2Fetch(reply);
  // the form's checkboxes measure their hidden input (Radix), which jsdom cannot
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

describe('page 32: header, band and views (rulings 1–3)', () => {
  it('header and band: Configuration › RCA library — eyebrow, title and the library tabs; the scope select named "Applies to"; no Event Hub exit', async () => {
    renderPage();
    await triggersCard();
    expect(screen.getByText('Configuration')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'RCA triggers' })).toBeInTheDocument();
    const tabs = screen.getByRole('link', { name: 'RCA triggers' });
    expect(tabs).toHaveAttribute('href', '/master-data/rca/triggers');
    expect(screen.getByRole('link', { name: 'RCA templates' })).toHaveAttribute('href', '/master-data/rca/templates');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(document.body.textContent).not.toContain('When a stop or failure calls for a root cause analysis');
    const band = screen.getByRole('group', { name: 'RCA trigger scope' });
    const scope = within(band).getByRole('combobox', { name: 'Applies to' }) as HTMLSelectElement;
    expect(scope.options[0].text).toBe('Whole plant');
    expect([...scope.options].map((option) => option.text)).toContain('HDPE Extruder 1');
    expect(within(band).queryByRole('link', { name: 'Event Hub' })).toBeNull();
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

  it('below 640 px the band is one summary button', async () => {
    narrow();
    renderPage();
    await triggersCard();
    expect(within(screen.getByRole('group', { name: 'RCA trigger scope' })).getByRole('button', { name: 'RCA trigger scope: Whole plant' })).toBeInTheDocument();
  });

  it('views: a manager approver gets In force · New version · Version history; no foot strip "Next" link', async () => {
    renderPage();
    await triggersCard();
    const views = screen.getByRole('navigation', { name: 'RCA trigger views' });
    expect(within(views).getAllByRole('link').map((link) => link.textContent)).toEqual(['In force', 'New version', 'Version history']);
    expect(within(views).getByRole('link', { name: 'In force' })).toHaveAttribute('aria-current', 'page');
    expect(within(views).getByRole('link', { name: 'New version' })).toHaveAttribute('href', '/master-data/rca/triggers?view=new');
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
  });

  it('filter race review: a scope chosen just before a view link is clicked is kept on that view', async () => {
    renderPage();
    await triggersCard();
    act(() => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Applies to' }), { target: { value: 'u1' } });
      fireEvent.click(within(screen.getByRole('navigation', { name: 'RCA trigger views' })).getByRole('link', { name: 'New version' }));
    });
    await waitFor(() => expect(where()).toBe('/master-data/rca/triggers?unit=u1&view=new'));
  });

  it('views: a reader gets no New version, and ?view=new shows In force', async () => {
    actAs('reliability_engineer');
    renderPage('/master-data/rca/triggers?view=new');
    await triggersCard();
    const views = screen.getByRole('navigation', { name: 'RCA trigger views' });
    expect(within(views).queryByRole('link', { name: 'New version' })).toBeNull();
    expect(within(views).getByRole('link', { name: 'Version history' })).toBeInTheDocument();
    expect(screen.queryByTestId('rca-policy-form')).toBeNull();
  });
});

describe('page 32: In force (rulings 4–9, Ask 2)', () => {
  it('the Triggers card: head line, help, one rule per row in the recommendation names', async () => {
    renderPage();
    const card = await triggersCard();
    expect(card).toHaveTextContent('Version 2 · in force since 18 Oct 19:48');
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

  it('the Investigation rules card: the three values that were hidden, the FMEA priority table and the methods table', async () => {
    renderPage();
    const card = await screen.findByRole('region', { name: 'Investigation rules' });
    expect(within(card).getByRole('button', { name: 'About this card: Investigation rules' })).toBeInTheDocument();
    const value = (label: string) => within(card).getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement;
    expect(value('Effectiveness')).toHaveTextContent('Any repeat is not effective for: Major');
    expect(value('5-Why')).toHaveTextContent('at least 1');
    const priority = within(card).getByRole('table', { name: 'FMEA priority rules' });
    expect(within(priority).getAllByRole('row').filter((row) => row.closest('tbody'))).toHaveLength(3);
    const methods = within(card).getByRole('table', { name: 'Methods by consequence class' });
    const significant = within(methods).getByRole('row', { name: /Significant/ });
    expect(significant).toHaveTextContent('Timeline + (Fishbone or Logic tree) + (5-Why or Fault tree)');
    expect(significant).toHaveTextContent('2');
    expect(document.body.textContent).not.toMatch(/five_why|logic_tree/);
  });

  it('a unit without its own version: the "Plant-wide" badge and one head line', async () => {
    renderPage('/master-data/rca/triggers?unit=u1');
    const card = await triggersCard();
    expect(within(card).getByText('Plant-wide')).toHaveAttribute('data-tone', 'neutral');
    expect(card).toHaveTextContent('Version 2 of the whole plant · this unit has no own version');
    expect(card).not.toHaveTextContent('in force since');
  });

  it('read-only line: a reader reads "Manager approvers change these settings."; a read-only role also sees the badge', async () => {
    actAs('reliability_engineer');
    const { unmount } = renderPage();
    expect(await screen.findByTestId('rca-policy-read-only')).toHaveTextContent('Manager approvers change these settings.');
    expect(screen.queryByTestId('read-only-hint')).toBeNull();
    unmount();
    actAs('viewer');
    renderPage();
    await screen.findByTestId('rca-policy-read-only');
    expect(screen.getByTestId('read-only-hint')).toBeInTheDocument();
  });

  it('phone: the methods table stacks with the column word "minimum team" (32.2) and the definition rows are one column', async () => {
    narrow();
    renderPage();
    const card = await screen.findByRole('region', { name: 'Investigation rules' });
    expect(within(card).getByText('Significant · minimum team 2')).toBeInTheDocument();
    expect(within(card).queryByText('Significant · team 2')).toBeNull();
    for (const list of document.querySelectorAll('dl')) expect(list).toHaveClass('grid-cols-1');
  });
});

describe('page 32: New version (rulings 10–15, Ask 4)', () => {
  it('one titleless card with its scope line and titled parts; 40 px selects; criticalities as text; the bad-actor words', async () => {
    renderPage('/master-data/rca/triggers?view=new');
    const card = await formCard();
    expect(card).toHaveTextContent('A version for the whole plant. It applies once a second manager approves it, to new and running events; earlier recommendations stay as they were.');
    expect(within(card).getByRole('button', { name: 'About this card: New version' })).toBeInTheDocument();
    const parts = within(card).getAllByRole('group').filter((group) => group.tagName === 'FIELDSET');
    // UI review 32.7: "Why this change" once, as the field's label with "(optional)"; its part keeps the rule, not the title
    expect(parts.map((part) => part.querySelector('legend')?.textContent)).toEqual(['Triggers', 'Critical assets and money limit', 'Effectiveness', 'FMEA and 5-Why', 'Methods per consequence class']);
    expect(within(card).getAllByText(/Why this change/)).toHaveLength(1);
    expect(within(card).getByLabelText('Why this change (optional)').tagName).toBe('TEXTAREA');
    // UI review 32.8: the factor is named in words, no label ends in a lone "×"
    expect(within(card).getByLabelText('Critical-asset threshold factor')).toHaveAccessibleDescription('0.5 halves the duration, quantity and bad-actor thresholds.');
    for (const label of card.querySelectorAll('label')) expect(label.textContent?.trim()).not.toMatch(/×$/);
    for (const select of card.querySelectorAll('select')) expect(select).toHaveClass('h-8');
    expect(within(card).getByLabelText('Critical asset criticalities')).not.toHaveAttribute('inputmode');
    const badActor = within(card).getByLabelText('Bad-actor trigger: same-mode unplanned downtime (hours)');
    expect(badActor).toHaveAccessibleDescription('Unplanned downtime of one asset and failure mode, summed back over the window from each stop; empty = off.');
  });

  it('field messages: an out-of-range field says why; Save says why it is disabled; the money limit is in USD, fixed', async () => {
    renderPage('/master-data/rca/triggers?view=new');
    const card = await formCard();
    const days = card.querySelector('#rca-repeat-days') as HTMLInputElement;
    fireEvent.change(days, { target: { value: '0' } });
    expect(days).toHaveAttribute('aria-invalid', 'true');
    expect(days).toHaveAccessibleDescription('Enter a whole number of 1 or more');
    const save = within(card).getByRole('button', { name: 'Send for approval' });
    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(save).toHaveAccessibleDescription('Correct the marked fields first.');
    fireEvent.change(days, { target: { value: '30' } });
    // USD only (owner decision 9): no currency to choose; the limit is sent in USD
    expect(within(card).queryByLabelText('Money limit currency')).toBeNull();
    expect(within(card).getByTestId('rca-cost-currency')).toHaveTextContent('Money limit currencyUSD');
    fireEvent.change(within(card).getByLabelText('Money limit (approved value, optional)'), { target: { value: '10000' } });
    expect(save).not.toHaveAttribute('aria-disabled');
    fireEvent.click(save);
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0].body).toMatchObject({ costThreshold: 10000, costCurrency: 'USD' });
  });

  it('method picker: groups by name, toggles sent, an empty group not sent, no keys on screen', async () => {
    renderPage('/master-data/rca/triggers?view=new');
    const card = await formCard();
    const tier = within(card).getByTestId('rca-tier-significant');
    const groups = within(tier).getAllByRole('group', { name: /^Significant group \d$/ });
    expect(groups).toHaveLength(3);
    expect(within(groups[0]).getByRole('button', { name: 'Timeline' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(groups[1]).getByRole('button', { name: 'FMEA' }));
    fireEvent.click(within(tier).getByRole('button', { name: 'Add a group' }));
    expect(within(tier).getAllByRole('group', { name: /^Significant group \d$/ })).toHaveLength(4);
    for (const field of card.querySelectorAll('input, textarea')) expect((field as HTMLInputElement).value).not.toMatch(/five_why|logic_tree|fault_tree/);
    fireEvent.click(within(card).getByRole('button', { name: 'Send for approval' }));
    await waitFor(() => expect(posts()).toHaveLength(1));
    const sent = posts()[0].body as { investigation: Record<string, { methodGroups: string[][] }> };
    expect(sent.investigation.significant.methodGroups).toHaveLength(3);
    expect(sent.investigation.significant.methodGroups[1]).toContain('fmea');
  });

  it('leave guard: views and the band scope ask before typed values are dropped; nothing typed, nothing asked', async () => {
    renderPage('/master-data/rca/triggers?view=new');
    await formCard();
    fireEvent.click(screen.getByRole('link', { name: 'Version history' }));
    await waitFor(() => expect(where()).toBe('/master-data/rca/triggers?view=history'));
    fireEvent.click(screen.getByRole('link', { name: 'New version' }));
    fireEvent.change(within(await formCard()).getByLabelText('Long unplanned stop (minutes)'), { target: { value: '90' } });
    fireEvent.click(screen.getByRole('link', { name: 'Version history' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Leave this page?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(where()).toBe('/master-data/rca/triggers?view=new');
    expect(within(await formCard()).getByLabelText('Long unplanned stop (minutes)')).toHaveValue('90');
    fireEvent.change(screen.getByRole('combobox', { name: 'Applies to' }), { target: { value: 'u1' } });
    const again = await screen.findByRole('alertdialog', { name: 'Leave this page?' });
    fireEvent.click(within(again).getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(where()).toBe('/master-data/rca/triggers?view=new');
  });

  it('after saving: In force keeps version 2, says "Sent for approval" and lists version 3 awaiting a second manager (C02)', async () => {
    renderPage('/master-data/rca/triggers?view=new');
    const card = await formCard();
    fireEvent.click(within(card).getByRole('button', { name: 'Send for approval' }));
    expect(await screen.findByText('Sent for approval — a second person approves it before it applies')).toHaveAttribute('role', 'status');
    expect(await triggersCard()).toHaveTextContent('Version 2 · in force since');
    expect(where()).toBe('/master-data/rca/triggers');
    expect(await screen.findByText('Version 3 — awaiting approval')).toBeInTheDocument();
    expect(screen.getByTestId('policy-waiting')).toHaveTextContent('Waiting for a second person');
    expect(screen.queryByTestId('policy-approve')).toBeNull();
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

  it('a titleless card; one trigger per line, short dates, "Not stated"; a row opens its version in full', async () => {
    renderPage('/master-data/rca/triggers?view=history');
    const card = await screen.findByRole('region', { name: 'Version history' });
    expect(card.querySelector('h2')).toHaveClass('sr-only');
    expect(within(card).getByRole('table', { name: 'RCA trigger policy versions' })).toBeInTheDocument();
    await waitFor(() => expect(bodyRows()).toHaveLength(2));
    const [second, first] = bodyRows();
    expect(second).toHaveTextContent('Long unplanned stop: 2 h');
    expect(second).toHaveTextContent('Bad-actor trigger: 8 h in 90 days');
    expect(second).toHaveTextContent('High valued loss: Off');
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
    expect(within(opened).getByText('Effectiveness', { selector: 'dt' }).nextElementSibling).toHaveTextContent('at least 720 run hours after');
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

  it('an operator reads no money line in any row', async () => {
    actAs('operator');
    versions = [withoutMoney(DEMO_V2), withoutMoney(HDPE_V1)];
    renderPage('/master-data/rca/triggers?view=history');
    await waitFor(() => expect(bodyRows()).toHaveLength(2));
    for (const row of bodyRows()) expect(row).not.toHaveTextContent('High valued loss');
  });

  it('phone: each version stacks, line 1 the version and when it was in force', async () => {
    narrow();
    renderPage('/master-data/rca/triggers?view=history');
    await waitFor(() => expect(bodyRows()).toHaveLength(2));
    expect(bodyRows()[0]).toHaveTextContent('Version 2 · in force since 18 Oct 19:48');
    expect(bodyRows()[0]).toHaveTextContent('Bad-actor trigger: 8 h in 90 days');
  });
});
