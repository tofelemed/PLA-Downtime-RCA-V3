import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { actAs } from '@/test/acting-user';
import { envelope, json, notFound, serverError } from './page10-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { ProposeAdjustmentPage } = await import('./adjustments/propose-adjustment-page');
const { AdjustmentsSection } = await import('./adjustments/adjustments-section');

/** Isolated component-test data for page 11 (the 29 Oct day period of HDPE Extruder 1); never sent to a running backend. */
const START = '2026-10-28T20:30:00.000Z';
const TWO_PM = '2026-10-29T10:30:00.000Z';
const END = '2026-10-29T20:30:00.000Z';
const FORM = '/plans/plan1/periods/p29/adjustments/new';
const BACK = '/plans/plan1/periods/p29/actuals?view=current';
const ENTRY = { listSearch: '/events/e1', gridSearch: '?state=draft' };
const FOLLOWING = Node.DOCUMENT_POSITION_FOLLOWING;

type Json = Record<string, unknown>;
const sliceOf = (id: string, productId: string, windowFrom = START, windowTo = END): Json => ({
  id, productId, profileId: null, planPeriodId: null, source: 'plan', windowFrom, windowTo, campaignFrom: null, campaignTo: null, quantityUom: 't', actualsPolicyId: null, actuals: null,
});
const SAVED: Json = { id: 'adj-1', sliceId: 's1', kind: 'good', quantity: '-5', uom: 't', basis: 'measured', reason: 'Silo 3 recount', evidenceRef: 'WB-1029', state: 'proposed', authorId: 'user-1', decidedBy: null };
const RECON: Json = { periodId: 'p29', unitId: 'u1', utcStart: START, utcEnd: END, isDayGrain: true, lossBasis: 'declared', slices: [], lines: [], candidates: [] };
const refusal = (status: number, code: string, fieldErrors: Json[] = []) => json({ code, message: code, correlationId: `c-${status}`, retryable: false, fieldErrors }, status);
const list = (items: unknown[]) => json({ items, nextCursor: null });

interface Call {
  method: string;
  url: URL;
  body: Json | null;
}

interface Server {
  calls: Call[];
  slices: Json[];
  period: (posted: boolean) => Response | Promise<Response>;
  reconciliation: () => Response;
  post: () => Response | Promise<Response>;
}

let server: Server;

function detailOf(slices: Json[], posted: boolean): Json {
  return { id: 'p29', unitId: 'u1', shiftInstanceId: null, utcStart: START, utcEnd: END, localDate: '2026-10-29', shiftName: 'Day', isExcluded: false, exclusionKind: null, selectedPlanVersionId: null, slices, adjustments: posted ? [SAVED] : [], warnings: [] };
}

function routeOf(call: Call): Response | Promise<Response> {
  const path = call.url.pathname;
  if (call.method === 'POST' && path.endsWith('/actuals/adjustments')) return server.post();
  if (path.endsWith('/production-periods/p29')) return server.period(server.calls.some((c) => c.method === 'POST'));
  if (path.endsWith('/production-periods/p29/reconciliation')) return server.reconciliation();
  if (path.endsWith('/units')) return list([{ id: 'u1', name: 'HDPE Extruder 1' }]);
  if (path.endsWith('/products')) return list([{ id: 'prod-a', name: 'HDPE grade A' }, { id: 'prod-b', name: 'HDPE grade B' }]);
  return list([]);
}

function install(): Server {
  const fresh: Server = {
    calls: [],
    slices: [sliceOf('s1', 'prod-a')],
    period: (posted) => json(envelope(detailOf(fresh.slices, posted))),
    reconciliation: () => json(RECON),
    post: () => json(SAVED, 201),
  };
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
    const call = { method: init?.method ?? 'GET', url: new URL(String(input), 'http://localhost'), body: init?.body ? (JSON.parse(String(init.body)) as Json) : null };
    fresh.calls.push(call);
    return routeOf(call);
  }));
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  actAs('SuperAdmin');
  return fresh;
}

/** Test-only: the address with its hash and the navigation state. */
function Probe() {
  const location = useLocation();
  return (
    <output data-testid="probe" data-state={JSON.stringify(location.state ?? null)}>
      {location.pathname + location.search + location.hash}
    </output>
  );
}

function open(state: unknown = ENTRY) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[{ pathname: FORM, search: '?view=current', state }]}>
        <Routes>
          <Route path="/plans/:planId/periods/:periodId/adjustments/new" element={<ProposeAdjustmentPage />} />
          <Route path="/plans/:planId/periods/:periodId/actuals" element={<><Probe /><AdjustmentsSection planId="plan1" periodId="p29" /></>} />
          <Route path="*" element={<Probe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const band = () => screen.getByRole('group', { name: 'Period' });
const form = () => screen.findByTestId('adjustment-form');
const probe = () => screen.getByTestId('probe');
const probeState = () => JSON.parse(probe().getAttribute('data-state') ?? 'null') as unknown;
const posts = () => server.calls.filter((c) => c.method === 'POST');
const periodGets = () => server.calls.filter((c) => c.method === 'GET' && c.url.pathname.endsWith('/production-periods/p29')).length;
const productSelect = () => screen.getByRole('combobox', { name: /^Product/ });
const optionTexts = () => Array.from(productSelect().querySelectorAll('option')).map((o) => o.textContent);
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });

function fillValid() {
  fireEvent.change(screen.getByLabelText(/^Change/), { target: { value: '-5' } });
  fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Silo 3 recount' } });
  fireEvent.change(screen.getByLabelText(/^Evidence/), { target: { value: 'WB-1029' } });
}

async function proposeAndReadAlert() {
  const view = open();
  await form();
  fillValid();
  fireEvent.click(screen.getByTestId('adjustment-save'));
  const alert = await screen.findByRole('alert');
  return { view, alert };
}

describe('page 11 — Propose an actuals adjustment', () => {
  beforeEach(() => {
    server = install();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    actAs('SuperAdmin');
  });

  it('1 · header is eyebrow and title only', async () => {
    open();
    await form();
    const h1 = screen.getByRole('heading', { level: 1, name: 'Propose an actuals adjustment' });
    expect(screen.getByText('Production loss analysis')).toBeInTheDocument();
    expect(document.querySelector('nav[aria-label="Breadcrumb"]')).toBeNull();
    for (const link of screen.getAllByRole('link')) expect(h1.compareDocumentPosition(link) & FOLLOWING).toBeTruthy();
    expect(document.body.textContent).not.toContain('A manager approver who is not you');
    await waitFor(() => expect(document.title.startsWith('Production loss analysis · Propose an actuals adjustment')).toBe(true));
  });

  it('2 · band states the period once, read-only, with the unit', async () => {
    open();
    await form();
    const period = within(band()).getByTestId('adjustment-period');
    expect(period.textContent).toBe('29 Oct · Day');
    expect(period).toHaveAttribute('aria-readonly', 'true');
    expect(period).toHaveAccessibleName('Period');
    expect(await within(band()).findByText('HDPE Extruder 1')).toBeInTheDocument();
    expect(within(band()).queryByRole('combobox')).toBeNull();
    expect(within(band()).queryByRole('link')).toBeNull();
  });

  it('3 · one way back: Cancel, or the band end without the form', async () => {
    const view = open();
    await form();
    const back = screen.getAllByRole('link').filter((link) => link.getAttribute('href') === BACK);
    expect(back).toHaveLength(1);
    expect(back[0]).toHaveAccessibleName('Cancel');
    view.unmount();
    actAs('reliability_engineer', 'farid');
    open();
    await within(band()).findByTestId('adjustment-period');
    const exit = within(band()).getAllByRole('link').at(-1) as HTMLElement;
    expect(exit).toHaveAccessibleName('Actuals & quality');
    expect(exit).toHaveAttribute('href', BACK);
    expect(exit.className).toMatch(/\bborder\b/);
    expect(exit.querySelector('[data-exit-glyph]')).toHaveAttribute('aria-hidden', 'true');
    expect(band().textContent).not.toContain('↗');
    expect(screen.queryByTestId('adjustment-form')).toBeNull();
    fireEvent.click(exit);
    expect(probe().textContent).toBe(BACK);
    expect(probeState()).toEqual(ENTRY);
  });

  it('4 · declared note only on declared periods, never blocking', async () => {
    let view = open();
    const note = await screen.findByTestId('adjustment-declared-note');
    expect(note.textContent).toMatch(/^Declared basis:/);
    expect(note).toHaveTextContent('the statement takes its actual from the production loss event, not from the measured actuals this adjustment corrects.');
    view.unmount();
    server.reconciliation = () => json({ ...RECON, lossBasis: 'computed' });
    view = open();
    await form();
    await settle();
    expect(screen.queryByTestId('adjustment-declared-note')).toBeNull();
    view.unmount();
    server.reconciliation = () => serverError();
    open();
    await form();
    await settle();
    expect(screen.queryByTestId('adjustment-declared-note')).toBeNull();
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
    fillValid();
    fireEvent.click(screen.getByTestId('adjustment-save'));
    await waitFor(() => expect(posts()).toHaveLength(1));
  });

  it('5 · one help button holds the explanations', async () => {
    const user = userEvent.setup();
    open();
    await form();
    const buttons = screen.getAllByRole('button', { name: /^About this card/ });
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveAccessibleName('About this card: Actuals adjustment');
    for (const label of document.querySelectorAll('label, legend')) expect(label.textContent).not.toContain('e.g.');
    await user.click(buttons[0]);
    const dialog = screen.getByRole('dialog', { name: 'About actuals adjustments' });
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['What it does', 'Fields', 'Who decides', 'When it is refused', 'Declared periods']);
    expect(dialog).toHaveTextContent('A manager approver who is not you');
    expect(dialog).toHaveTextContent('never first-pass good');
  });

  it('6 · three titled parts with aligned controls', async () => {
    open();
    const card = await form();
    const parts = ['Correction', 'Reason and evidence', 'Measurement window (optional)'].map((name) => within(card).getByRole('group', { name }));
    expect(parts[0].compareDocumentPosition(parts[1]) & FOLLOWING).toBeTruthy();
    expect(parts[1].compareDocumentPosition(parts[2]) & FOLLOWING).toBeTruthy();
    for (const id of ['adjSlice', 'adjKind', 'adjQuantity', 'adjBasis']) expect(parts[0]).toContainElement(document.getElementById(id));
    for (const id of ['adjReason', 'adjEvidence']) expect(parts[1]).toContainElement(document.getElementById(id));
    for (const name of ['Measured from', 'Measured to']) expect(within(parts[2]).getByRole('group', { name })).toBeInTheDocument();
    for (const id of ['adjSlice', 'adjKind', 'adjBasis']) expect(document.getElementById(id)).toHaveClass('h-10');
    expect(document.getElementById('adjReason')?.parentElement).toHaveClass('sm:col-span-2');
  });

  it('7 · labels name the field, examples are placeholders', async () => {
    open();
    await form();
    // the name is the label and the required marker's hidden word, nothing else
    expect(screen.getByRole('textbox', { name: /^Change \(t\)\s*required$/ })).toHaveAttribute('placeholder', 'e.g. -5');
    expect(screen.getByRole('textbox', { name: /^Evidence\s*required$/ })).toHaveAttribute('placeholder', 'Ticket, report or sample number');
    expect(screen.getByRole('group', { name: 'Measured from' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Measured to' })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\(optional\).*\(optional\)/);
  });

  it('8 · product options: name only; times with several slices', async () => {
    let view = open();
    await form();
    await waitFor(() => expect(optionTexts()).toEqual(['HDPE grade A']));
    view.unmount();
    server.slices = [sliceOf('s1', 'prod-a', START, TWO_PM), sliceOf('s2', 'prod-b', TWO_PM, END)];
    view = open();
    await form();
    await waitFor(() => expect(optionTexts()).toEqual(['HDPE grade A · 00:00 – 14:00', 'HDPE grade B · 14:00 – 00:00']));
    view.unmount();
    server.slices = [sliceOf('s1', 'prod-a', START, TWO_PM), sliceOf('s2', 'prod-a', TWO_PM, END)];
    open();
    await form();
    await waitFor(() => expect(new Set(optionTexts()).size).toBe(2));
  });

  it('9 · the window hint follows the chosen product', async () => {
    const view = open();
    await form();
    expect(screen.getByRole('group', { name: 'Measurement window (optional)' })).toHaveAccessibleDescription('Within 29 Oct 00:00 – 30 Oct 00:00');
    view.unmount();
    server.slices = [sliceOf('s1', 'prod-a', START, TWO_PM), sliceOf('s2', 'prod-b', TWO_PM, END)];
    open();
    await form();
    const part = screen.getByRole('group', { name: 'Measurement window (optional)' });
    expect(part).toHaveAccessibleDescription('Within 29 Oct 00:00 – 14:00');
    fireEvent.change(productSelect(), { target: { value: 's2' } });
    expect(part).toHaveAccessibleDescription('Within 29 Oct 14:00 – 30 Oct 00:00');
  });

  it('10 · submit says why it waits or cannot run', async () => {
    server.post = () => new Promise<Response>(() => undefined);
    const view = open();
    await form();
    fillValid();
    fireEvent.click(screen.getByTestId('adjustment-save'));
    await waitFor(() => expect(screen.getByTestId('adjustment-save')).toHaveTextContent('Proposing…'));
    expect(screen.getByTestId('adjustment-save')).toBeDisabled();
    view.unmount();
    server.slices = [];
    server.post = () => json(SAVED, 201);
    open();
    await form();
    const save = screen.getByTestId('adjustment-save');
    expect(save).toBeDisabled();
    expect(screen.getByTestId('disabled-reason')).toHaveTextContent('No product in this period to adjust.');
    expect(save).toHaveAccessibleDescription('No product in this period to adjust.');
    const before = posts().length;
    fireEvent.click(save);
    expect(posts()).toHaveLength(before);
  });

  it('11 · refusals name the reason in the form’s words', async () => {
    server.post = () => refusal(422, 'ADJUSTMENT_NEGATIVE_GOOD');
    let { view, alert } = await proposeAndReadAlert();
    expect(alert).toHaveTextContent('The adjustment makes good quantity negative');
    expect(alert).toHaveTextContent('Correct the adjusted quantities.');
    expect(screen.queryByText('The adjustment was not saved')).toBeNull();
    view.unmount();
    server.post = () => refusal(422, 'INVALID_RANGE');
    ({ view, alert } = await proposeAndReadAlert());
    expect(alert).toHaveTextContent('The measurement window is outside this product’s time');
    view.unmount();
    server.post = () => refusal(400, 'VALIDATION_FAILED', [{ field: 'evidenceRef', message: 'evidenceRef must be shorter than or equal to 2000 characters', constraint: 'maxLength' }]);
    ({ alert } = await proposeAndReadAlert());
    const field = within(alert).getByTestId('field-messages');
    expect(field).toHaveTextContent('Evidence: Must be shorter than or equal to 2000 characters');
    expect(alert.textContent).not.toMatch(/Evidence ref/i);
  });

  it('12 · after proposing: the new row, with the period page’s context', async () => {
    const view = open();
    await form();
    fillValid();
    fireEvent.click(screen.getByTestId('adjustment-save'));
    await waitFor(() => expect(probe().textContent).toBe(`${BACK}#adjustment-adj-1`));
    expect(probeState()).toEqual(ENTRY);
    await waitFor(() => expect(document.getElementById('adjustment-adj-1')).not.toBeNull());
    view.unmount();
    open();
    await form();
    fireEvent.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(probe().textContent).toBe(BACK);
    expect(probeState()).toEqual(ENTRY);
  });

  it('13 · states: loading, Retry, not found, role words', async () => {
    server.period = () => new Promise<Response>(() => undefined);
    let view = open();
    expect(await within(band()).findByRole('status')).toHaveAccessibleName('Loading the period');
    expect(within(band()).queryByRole('link')).toBeNull();
    view.unmount();
    server.period = () => serverError();
    view = open();
    const retry = await screen.findByRole('button', { name: 'Retry' });
    const before = periodGets();
    fireEvent.click(retry);
    await waitFor(() => expect(periodGets()).toBe(before + 1));
    view.unmount();
    server.period = () => notFound();
    view = open();
    expect(await screen.findByRole('link', { name: 'Back to Period accounting' })).toHaveAttribute('href', '/plans/plan1');
    view.unmount();
    server.period = (posted) => json(envelope(detailOf(server.slices, posted)));
    actAs('reliability_engineer', 'farid');
    view = open();
    expect(await screen.findByText('Production engineers, production accountants and manager approvers propose adjustments.')).toBeInTheDocument();
    view.unmount();
    actAs('production_accountant', 'sara');
    open();
    expect(await form()).toBeInTheDocument();
  });

  it('14 · no time zone and no ISO date on the page', async () => {
    open();
    await form();
    await within(band()).findByText('HDPE Extruder 1');
    expect(document.body.textContent).not.toMatch(/Asia\/Tehran|\+03:30/);
    expect(document.body.textContent).not.toMatch(/2026-10-29/);
  });

  it('15 · the payload is unchanged', async () => {
    const view = open();
    await form();
    fillValid();
    fireEvent.change(screen.getByLabelText('Measured from date'), { target: { value: '2026-10-29' } });
    fireEvent.blur(screen.getByLabelText('Measured from date'));
    fireEvent.change(screen.getByLabelText('Measured from time'), { target: { value: '08:00' } });
    fireEvent.blur(screen.getByLabelText('Measured from time'));
    fireEvent.change(screen.getByLabelText('Measured to date'), { target: { value: '2026-10-29' } });
    fireEvent.blur(screen.getByLabelText('Measured to date'));
    fireEvent.change(screen.getByLabelText('Measured to time'), { target: { value: '12:00' } });
    fireEvent.blur(screen.getByLabelText('Measured to time'));
    fireEvent.click(screen.getByTestId('adjustment-save'));
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0].body).toEqual({ sliceId: 's1', kind: 'good', quantity: '-5', basis: 'measured', reason: 'Silo 3 recount', evidenceRef: 'WB-1029', windowFrom: '2026-10-29T04:30:00.000Z', windowTo: '2026-10-29T08:30:00.000Z' });
    view.unmount();
    open();
    await form();
    fillValid();
    fireEvent.click(screen.getByTestId('adjustment-save'));
    await waitFor(() => expect(posts()).toHaveLength(2));
    expect(posts()[1].body).toEqual({ sliceId: 's1', kind: 'good', quantity: '-5', basis: 'measured', reason: 'Silo 3 recount', evidenceRef: 'WB-1029' });
  });
});
