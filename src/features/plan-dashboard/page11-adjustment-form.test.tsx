import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

const parent = () => screen.getByTestId('page-parent');
const form = () => screen.findByTestId('adjustment-form');
const probe = () => screen.getByTestId('probe');
const probeState = () => JSON.parse(probe().getAttribute('data-state') ?? 'null') as unknown;
const posts = () => server.calls.filter((c) => c.method === 'POST');
const periodGets = () => server.calls.filter((c) => c.method === 'GET' && c.url.pathname.endsWith('/production-periods/p29')).length;
const productSelect = () => screen.getByRole('combobox', { name: /^Product/ });
const optionTexts = () => Array.from(productSelect().querySelectorAll('option')).map((o) => o.textContent);
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
const propose = () => fireEvent.click(screen.getByRole('button', { name: 'Propose adjustment' }));

/** Fills the three required fields, walking to the window step (Next checks each step on the way). */
function fillValid() {
  fireEvent.change(screen.getByLabelText(/^Change/), { target: { value: '-5' } });
  next();
  fireEvent.change(screen.getByRole('textbox', { name: /^Reason/ }), { target: { value: 'Silo 3 recount' } });
  fireEvent.change(screen.getByRole('textbox', { name: /^Evidence/ }), { target: { value: 'WB-1029' } });
  next();
}

/** Valid values, then on to the review. */
function toReview() {
  fillValid();
  next();
}

async function proposeAndReadAlert() {
  const view = open();
  await form();
  toReview();
  propose();
  const alert = await screen.findByRole('alert');
  return { view, alert };
}

describe('page 11 — Propose adjustment (owner P02 step form)', () => {
  beforeEach(() => {
    server = install();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    actAs('SuperAdmin');
  });

  it('1 · the title names the period as its parent link; no eyebrow, no period band, no help', async () => {
    open();
    await form();
    expect(screen.getByRole('heading', { level: 1, name: 'Propose adjustment' })).toBeInTheDocument();
    await waitFor(() => expect(parent()).toHaveTextContent('29 Oct'));
    expect(parent()).toHaveAttribute('href', BACK);
    expect(screen.queryByText('Production loss analysis')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Period' })).toBeNull();
    expect(screen.queryAllByRole('button', { name: /^About this card/ })).toHaveLength(0);
    expect(document.body.textContent).not.toContain('A manager approver who is not you');
    await waitFor(() => expect(document.title).toContain('Propose adjustment'));
  });

  it('3 · ways back: Cancel and the parent link, with the period page’s context; the parent stays without the form', async () => {
    const view = open();
    await form();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(probe().textContent).toBe(BACK));
    expect(probeState()).toEqual(ENTRY);
    view.unmount();
    actAs('reliability_engineer', 'farid');
    open();
    expect(await screen.findByText('Production engineers, production accountants and manager approvers propose adjustments.')).toBeInTheDocument();
    expect(parent()).toHaveAttribute('href', BACK);
    expect(screen.queryByTestId('adjustment-form')).toBeNull();
  });

  it('4 · the declared basis is the title’s one "!", only on declared periods, never blocking', async () => {
    let view = open();
    const glyph = await screen.findByTestId('adjustment-declared-note');
    expect(glyph).toHaveAccessibleName('Declared period: the statement keeps the OT actual; this corrects the measured actuals.');
    expect(screen.getByRole('heading', { level: 1 }).parentElement).toContainElement(glyph);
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
    toReview();
    propose();
    await waitFor(() => expect(posts()).toHaveLength(1));
  });

  it('6 · four steps; Next checks the step’s own fields and keeps the step until they pass', async () => {
    open();
    await form();
    const steps = within(screen.getByTestId('step-indicator')).getAllByRole('button').map((b) => b.textContent);
    expect(steps).toEqual(['1Correction', '2Reason & evidence', '3Measurement window', '4Review']);
    for (const id of ['adjSlice', 'adjKind', 'adjQuantity', 'adjBasis']) expect(document.getElementById(id)).not.toBeNull();
    next();
    expect(await screen.findByTestId('field-error-adjQuantity')).toBeInTheDocument();
    expect(screen.getByTestId('adjustment-form-step-correction')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Change/), { target: { value: '-5' } });
    next();
    for (const id of ['adjReason', 'adjEvidence']) expect(document.getElementById(id)).not.toBeNull();
    next();
    expect(screen.getByTestId('field-error-adjReason')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: /^Reason/ }), { target: { value: 'Silo 3 recount' } });
    fireEvent.change(screen.getByRole('textbox', { name: /^Evidence/ }), { target: { value: 'WB-1029' } });
    next();
    for (const name of ['Measured from', 'Measured to']) expect(screen.getByRole('group', { name })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Within /);
    fireEvent.change(screen.getByLabelText('Measured from date'), { target: { value: '2026-10-29' } });
    next();
    expect(screen.getByText('Enter both ends of the measurement window, or neither')).toBeInTheDocument();
    expect(screen.getByTestId('adjustment-form-step-window')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('textbox', { name: /^Reason/ })).toHaveValue('Silo 3 recount');
  });

  it('7 · labels name the field, examples are placeholders, no hints under fields', async () => {
    open();
    await form();
    // the name is the label and the required marker's hidden word, nothing else
    expect(screen.getByRole('textbox', { name: /^Change \(t\)\s*required$/ })).toHaveAttribute('placeholder', 'e.g. -5');
    for (const id of ['adjSlice', 'adjKind', 'adjBasis']) expect(document.getElementById(id)).toHaveClass('h-8');
    fireEvent.change(screen.getByLabelText(/^Change/), { target: { value: '-5' } });
    next();
    expect(screen.getByRole('textbox', { name: /^Evidence\s*required$/ })).toHaveAttribute('placeholder', 'Ticket, report or sample number');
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

  it('9 · the review states the proposal once', async () => {
    open();
    await form();
    toReview();
    const review = screen.getByTestId('adjustment-review');
    for (const text of ['HDPE grade A', 'Good output', 'Measured', 'Silo 3 recount', 'WB-1029']) expect(review).toHaveTextContent(text);
    expect(review).not.toHaveTextContent('Measured from');
  });

  it('10 · the save says why it waits or cannot run', async () => {
    server.post = () => new Promise<Response>(() => undefined);
    const view = open();
    await form();
    toReview();
    propose();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled());
    view.unmount();
    server.slices = [];
    server.post = () => json(SAVED, 201);
    open();
    await form();
    const nextButton = screen.getByRole('button', { name: 'Next' });
    expect(nextButton).toBeDisabled();
    expect(nextButton).toHaveAccessibleDescription('No product in this period to adjust.');
    const before = posts().length;
    fireEvent.click(nextButton);
    expect(posts()).toHaveLength(before);
  });

  it('11 · refusals name the reason in the form’s words; Back to edit returns to the review', async () => {
    server.post = () => refusal(422, 'ADJUSTMENT_NEGATIVE_GOOD');
    let { view, alert } = await proposeAndReadAlert();
    expect(alert).toHaveTextContent('The adjustment makes good quantity negative');
    expect(alert).toHaveTextContent('Correct the adjusted quantities.');
    fireEvent.click(screen.getByRole('button', { name: 'Back to edit' }));
    expect(screen.getByTestId('adjustment-form-step-review')).toBeInTheDocument();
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

  it('12 · after proposing: the outcome, then "Open period" at the new row with the period page’s context', async () => {
    open();
    await form();
    toReview();
    propose();
    expect(await screen.findByRole('status')).toHaveTextContent('Adjustment proposed');
    fireEvent.click(screen.getByRole('button', { name: 'Open period' }));
    await waitFor(() => expect(probe().textContent).toBe(`${BACK}#adjustment-adj-1`));
    expect(probeState()).toEqual(ENTRY);
    await waitFor(() => expect(document.getElementById('adjustment-adj-1')).not.toBeNull());
  });

  it('13 · states: loading, Retry, not found, role words', async () => {
    server.period = () => new Promise<Response>(() => undefined);
    let view = open();
    expect(await screen.findByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(parent()).toHaveTextContent('Period');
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
    toReview();
    expect(document.body.textContent).not.toMatch(/Asia\/Tehran|\+03:30/);
    expect(document.body.textContent).not.toMatch(/2026-10-29/);
  });

  it('15 · the payload is unchanged', async () => {
    const view = open();
    await form();
    fillValid();
    fireEvent.change(screen.getByLabelText('Measured from date'), { target: { value: '2026-10-29' } });
    fireEvent.change(screen.getByLabelText('Measured from time'), { target: { value: '08:00' } });
    fireEvent.change(screen.getByLabelText('Measured to date'), { target: { value: '2026-10-29' } });
    fireEvent.change(screen.getByLabelText('Measured to time'), { target: { value: '12:00' } });
    next();
    propose();
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0].body).toEqual({ sliceId: 's1', kind: 'good', quantity: '-5', basis: 'measured', reason: 'Silo 3 recount', evidenceRef: 'WB-1029', windowFrom: '2026-10-29T04:30:00.000Z', windowTo: '2026-10-29T08:30:00.000Z' });
    view.unmount();
    open();
    await form();
    toReview();
    propose();
    await waitFor(() => expect(posts()).toHaveLength(2));
    expect(posts()[1].body).toEqual({ sliceId: 's1', kind: 'good', quantity: '-5', basis: 'measured', reason: 'Silo 3 recount', evidenceRef: 'WB-1029' });
  });
});
