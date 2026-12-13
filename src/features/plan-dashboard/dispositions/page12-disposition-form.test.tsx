import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { actAs } from '@/test/acting-user';
import { envelope, json, notFound, serverError } from '../page10-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'UTC', source: 'plant' }) }));

const { RecordDispositionPage } = await import('./record-disposition-page');
const { DispositionsSection } = await import('./dispositions-section');

/** Isolated component-test data for page 12 (the 29 Oct day period of HDPE Extruder 1); never sent to a running backend. */
const START = '2026-10-28T20:30:00.000Z';
const END = '2026-10-29T20:30:00.000Z';
const FORM = '/plans/plan1/periods/p1/dispositions/new';
const ACTUALS = '/plans/plan1/periods/p1/actuals';
const BACK = `${ACTUALS}?keep=scope`;
const CORRECT = '?keep=scope&supersedes=d-a';
const ENTRY = { listSearch: '/events/e1', gridSearch: '?residual=above' };
const NO_ACCESS = 'Operators, production engineers, production accountants, manager approvers and Quality / Lab approvers record dispositions.';
const CANNOT = 'This disposition cannot be corrected: it is not approved, it was already corrected, or a correction of it is waiting for approval.';

type Json = Record<string, unknown>;
const sliceOf = (id: string, productId: string): Json => ({
  id, productId, profileId: null, planPeriodId: null, source: 'plan', windowFrom: START, windowTo: END, campaignFrom: null, campaignTo: null, quantityUom: 't', actualsPolicyId: null, actuals: null,
});
const disposition = (id: string, lotCode: string, dispositionClass: string, quantity: string): Json => ({
  id, unitId: 'u1', productId: 'prod-1', lotCode, dispositionClass, quantity, uom: 't', productionStart: START, productionEnd: END, labReleasedAt: null, recoveryOfId: null,
  remeasured: false, productionEventId: null, supersedesId: null, reason: null, evidenceRef: null, state: 'approved', authorId: 'leila', decidedBy: 'neda', decidedAt: END,
  decisionReason: null, supersededAt: null, createdAt: END, rowVersion: 1,
});
const D_A = disposition('d-a', 'L-1027-02', 'downgrade', '2');
const D_S = disposition('d-s', 'L-1027-05', 'scrap', '1');
const D_W = disposition('d-w', 'L-1027-07', 'wide_spec', '3');
const RECON: Json = { periodId: 'p1', unitId: 'u1', utcStart: START, utcEnd: END, isDayGrain: true, lossBasis: 'declared', slices: [], lines: [], candidates: [] };
const list = (items: unknown[], nextCursor: string | null = null) => json({ items, nextCursor });
const refusal = (status: number, code: string, message = code, fieldErrors: Json[] = []) => json({ code, message, correlationId: `c-${status}`, retryable: false, fieldErrors }, status);

interface Call {
  method: string;
  url: URL;
  body: Json | null;
}

interface Server {
  calls: Call[];
  slices: Json[];
  posted: Json[];
  period: () => Response | Promise<Response>;
  reconciliation: () => Response;
  periodList: () => Response | Promise<Response>;
  sources: () => Response | Promise<Response>;
  post: (body: Json) => Response | Promise<Response>;
}

let server: Server;

const detailOf = (slices: Json[]): Json => ({
  id: 'p1', unitId: 'u1', shiftInstanceId: null, utcStart: START, utcEnd: END, localDate: '2026-10-29', shiftName: 'Day', isExcluded: false, exclusionKind: null, selectedPlanVersionId: null, slices, adjustments: [], warnings: [],
});

function dispositionsRoute(call: Call): Response | Promise<Response> {
  if (call.method === 'POST') return server.post(call.body ?? {});
  return call.url.searchParams.get('state') === 'approved' ? server.sources() : server.periodList();
}

function routeOf(call: Call): Response | Promise<Response> {
  const path = call.url.pathname;
  if (path.endsWith('/lot-dispositions')) return dispositionsRoute(call);
  if (path.endsWith('/production-periods/p1')) return server.period();
  if (path.endsWith('/production-periods/p1/reconciliation')) return server.reconciliation();
  if (path.endsWith('/units')) return list([{ id: 'u1', name: 'HDPE Extruder 1' }]);
  if (path.endsWith('/products')) return list([{ id: 'prod-1', name: 'HDPE grade A' }, { id: 'prod-2', name: 'HDPE grade B' }]);
  return list([]);
}

function install(): Server {
  const fresh: Server = {
    calls: [],
    slices: [sliceOf('s1', 'prod-1')],
    posted: [],
    period: () => json(envelope(detailOf(fresh.slices))),
    reconciliation: () => json(RECON),
    periodList: () => list([D_A, D_S, D_W, ...fresh.posted]),
    sources: () => list([D_A, D_S, D_W]),
    post: (body) => {
      const saved = { ...D_A, ...body, id: 'd-new', state: 'proposed', authorId: 'user-1', decidedBy: null, decidedAt: null };
      fresh.posted.push(saved);
      return json(saved, 201);
    },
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

function openAt(pathname: string, search: string, state: unknown = ENTRY) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[{ pathname, search, state }]}>
        <Routes>
          <Route path="/plans/:planId/periods/:periodId/dispositions/new" element={<RecordDispositionPage />} />
          <Route path="/plans/:planId/periods/:periodId/actuals" element={<><Probe /><DispositionsSection planId="plan1" periodId="p1" timezone="UTC" /></>} />
          <Route path="*" element={<Probe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const open = (search = '?keep=scope', state: unknown = ENTRY) => openAt(FORM, search, state);
const parent = () => screen.getByTestId('page-parent');
const form = () => screen.findByTestId('disposition-form');
const probe = () => screen.getByTestId('probe');
const probeState = () => JSON.parse(probe().getAttribute('data-state') ?? 'null') as unknown;
const posts = () => server.calls.filter((c) => c.method === 'POST');
const gets = (match: (call: Call) => boolean) => server.calls.filter((c) => c.method === 'GET' && match(c)).length;
const isPeriod = (c: Call) => c.url.pathname.endsWith('/production-periods/p1');
const isSources = (c: Call) => c.url.pathname.endsWith('/lot-dispositions') && c.url.searchParams.get('state') === 'approved';
const isPeriodList = (c: Call) => c.url.pathname.endsWith('/lot-dispositions') && c.url.searchParams.get('state') === null;
const optionTexts = (id: string) => Array.from(document.getElementById(id)?.querySelectorAll('option') ?? []).map((o) => o.textContent);
const recoveryBox = () => screen.getByRole('checkbox', { name: 'Recovered from rework' });
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
const record = () => fireEvent.click(screen.getByRole('button', { name: 'Record disposition' }));

/** The two required lot fields, then on to the production interval (Next checks the lot step). */
function fillValid() {
  fireEvent.change(screen.getByLabelText(/^Lot number/), { target: { value: 'L-1029-06' } });
  fireEvent.change(screen.getByLabelText(/^Quantity \(t\)/), { target: { value: '0.25' } });
  next();
}

/** Valid values, then through the interval and the evidence to the review. */
function toReview() {
  fillValid();
  next();
  next();
}

async function saveAndReadAlert(post: Server['post']) {
  server.post = post;
  const view = open();
  await form();
  toReview();
  record();
  const alert = await screen.findByRole('alert');
  return { view, alert };
}

describe('page 12 — Record disposition (owner P02 step form)', () => {
  beforeEach(() => {
    server = install();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    actAs('SuperAdmin');
  });

  it('1 · the title names the period as its parent link; no eyebrow, no period band, no help', async () => {
    const view = open();
    await form();
    expect(screen.getByRole('heading', { level: 1, name: 'Record disposition' })).toBeInTheDocument();
    await waitFor(() => expect(parent()).toHaveTextContent('29 Oct'));
    expect(parent()).toHaveAttribute('href', BACK);
    expect(screen.queryByText('Production loss analysis')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Period' })).toBeNull();
    expect(screen.queryAllByRole('button', { name: /^About this card/ })).toHaveLength(0);
    expect(document.body.textContent).not.toMatch(/Asia\/Tehran|\+03:30|→/);
    expect(document.body.textContent).not.toContain('A Quality / Lab approver');
    await waitFor(() => expect(document.title).toContain('Record disposition'));
    view.unmount();
    open(CORRECT);
    await form();
    expect(screen.getByRole('heading', { level: 1, name: 'Correct disposition' })).toBeInTheDocument();
  });

  it('3 · ways back: Cancel and the parent link; the parent stays without the form', async () => {
    let view = open();
    await form();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(probe().textContent).toBe(BACK));
    expect(probeState()).toEqual(ENTRY);
    view.unmount();
    actAs('viewer', 'vic');
    view = open();
    expect(await screen.findByText(NO_ACCESS)).toBeInTheDocument();
    expect(screen.queryByTestId('disposition-form')).toBeNull();
    expect(parent()).toHaveAttribute('href', BACK);
    view.unmount();
    actAs('production_engineer', 'leila');
    open('?keep=scope&supersedes=d-x');
    expect(await screen.findByText(CANNOT)).toBeInTheDocument();
    expect(parent()).toHaveAttribute('href', BACK);
  });

  it('4 · the declared basis is the title’s one "!", only on declared periods', async () => {
    let view = open();
    const glyph = await screen.findByTestId('disposition-declared-note');
    expect(glyph).toHaveAccessibleName('Declared period: the statement keeps the OT actual; this reclassifies the measured actuals.');
    view.unmount();
    server.reconciliation = () => json({ ...RECON, lossBasis: 'computed' });
    view = open();
    await form();
    await settle();
    expect(screen.queryByTestId('disposition-declared-note')).toBeNull();
    view.unmount();
    server.reconciliation = () => serverError();
    open();
    await form();
    await settle();
    expect(screen.queryByTestId('disposition-declared-note')).toBeNull();
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
  });

  it('6 · four steps in order; the interval pair together in every mode', async () => {
    open();
    await form();
    const steps = within(screen.getByTestId('step-indicator')).getAllByRole('button').map((b) => b.textContent);
    expect(steps).toEqual(['1Lot', '2Production interval', '3Evidence', '4Review']);
    for (const id of ['dispProduct', 'dispLot', 'dispRecovery', 'dispClass', 'dispQuantity']) expect(document.getElementById(id)).not.toBeNull();
    fireEvent.click(recoveryBox());
    for (const id of ['dispRecoveryOf', 'dispRemeasured', 'dispQuantity']) expect(document.getElementById(id)).not.toBeNull();
    fireEvent.click(recoveryBox());
    fillValid();
    const intervalGroups = () => within(screen.getByTestId('disposition-form-step-interval')).getAllByRole('group').map((g) => g.querySelector('legend > span')?.firstChild?.textContent);
    expect(intervalGroups()).toEqual(['Produced from', 'Produced to']);
    next();
    expect(screen.getByRole('group', { name: 'Lab released' })).toBeInTheDocument();
    for (const id of ['dispEvidence', 'dispReason']) expect(document.getElementById(id)).not.toBeNull();
  });

  it('7 · selects share the inputs’ height', async () => {
    open();
    await form();
    for (const id of ['dispProduct', 'dispClass']) expect(document.getElementById(id)).toHaveClass('h-8');
    fireEvent.click(recoveryBox());
    expect(document.getElementById('dispRecoveryOf')).toHaveClass('h-8');
  });

  it('8 · labels name the field only', async () => {
    open();
    await form();
    expect(recoveryBox()).toBeInTheDocument();
    fireEvent.click(recoveryBox());
    expect(screen.getByRole('checkbox', { name: 'Reprocessed through this unit’s production meter' })).toBeChecked();
    fireEvent.click(recoveryBox());
    fillValid();
    next();
    expect(screen.getByRole('textbox', { name: 'Evidence' })).toHaveAttribute('placeholder', 'Lab certificate or sample number');
    expect(screen.getByLabelText('Note', { exact: true }).tagName).toBe('TEXTAREA');
    const text = document.body.textContent ?? '';
    expect(text).not.toContain('(optional)');
    expect(text).not.toContain('saleable again');
    expect(text).not.toContain('(not new output)');
  });

  it('9 · disabled controls say why', async () => {
    let view = open(CORRECT);
    await form();
    expect(document.getElementById('dispProduct')).toBeDisabled();
    expect(document.getElementById('dispProduct')).toHaveAccessibleDescription('A correction keeps the product.');
    view.unmount();
    server.slices = [];
    view = open();
    await form();
    expect(document.getElementById('dispProduct')).toBeDisabled();
    expect(document.getElementById('dispProduct')).toHaveAccessibleDescription('No product in this period to record.');
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveAccessibleDescription('No product in this period to record.');
    view.unmount();
    server.slices = [sliceOf('s1', 'prod-1')];
    server.post = () => new Promise<Response>(() => undefined);
    view = open();
    await form();
    toReview();
    record();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled());
    view.unmount();
    open(CORRECT);
    await form();
    next();
    next();
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Propose the correction' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled());
  });

  it('10 · Recovers states its list', async () => {
    server.sources = () => new Promise<Response>(() => undefined);
    let view = open();
    await form();
    fireEvent.click(recoveryBox());
    expect(await screen.findByText('Loading approved dispositions…')).toBeInTheDocument();
    view.unmount();
    server.sources = () => serverError();
    view = open();
    await form();
    fireEvent.click(recoveryBox());
    expect(await screen.findByText('Approved dispositions could not be loaded.')).toBeInTheDocument();
    const before = gets(isSources);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(gets(isSources)).toBe(before + 1));
    view.unmount();
    server.sources = () => list([D_S, D_W]);
    view = open();
    await form();
    fireEvent.click(recoveryBox());
    const select = document.getElementById('dispRecoveryOf') as HTMLSelectElement;
    await waitFor(() => expect(select).toBeDisabled());
    expect(select).toHaveAccessibleDescription('No approved downgrade, transition off-grade or rework of this unit to recover.');
    view.unmount();
    server.sources = () => list([D_A, D_S, D_W], 'c');
    open();
    await form();
    fireEvent.click(recoveryBox());
    expect(await screen.findByText('Only the 200 newest approved dispositions are listed.')).toBeInTheDocument();
    expect(optionTexts('dispRecoveryOf')).toEqual(['— choose the original disposition —', 'L-1027-02 · Downgrade / off-grade (sold at a discount) · 2 t']);
  });

  it('11 · each product once', async () => {
    server.slices = [sliceOf('s1', 'prod-1'), sliceOf('s2', 'prod-2'), sliceOf('s3', 'prod-1')];
    open();
    await form();
    await waitFor(() => expect(optionTexts('dispProduct')).toEqual(['HDPE grade A', 'HDPE grade B']));
  });

  it('12 · loading and errors offer Retry; the parent link stays', async () => {
    server.period = () => new Promise<Response>(() => undefined);
    let view = open();
    expect(await screen.findByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(parent()).toHaveTextContent('Period');
    view.unmount();
    server.period = () => serverError();
    view = open();
    const retry = await screen.findByRole('button', { name: 'Retry' });
    expect(parent()).toHaveAttribute('href', BACK);
    const before = gets(isPeriod);
    fireEvent.click(retry);
    await waitFor(() => expect(gets(isPeriod)).toBe(before + 1));
    view.unmount();
    server.period = () => notFound();
    view = open();
    expect(await screen.findByRole('link', { name: 'Back to Period accounting' })).toHaveAttribute('href', '/plans/plan1');
    view.unmount();
    server.period = () => json(envelope(detailOf(server.slices)));
    server.periodList = () => serverError();
    open(CORRECT);
    const again = await screen.findByRole('button', { name: 'Retry' });
    expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull();
    const lists = gets(isPeriodList);
    fireEvent.click(again);
    await waitFor(() => expect(gets(isPeriodList)).toBe(lists + 1));
  });

  it('13 · refusals in the form’s words', async () => {
    let { view, alert } = await saveAndReadAlert(() => refusal(422, 'INVALID_RANGE'));
    expect(alert).toHaveTextContent('The production interval is not valid');
    expect(alert).toHaveTextContent('The end must be after the start and not in the future; a recovery starts after the disposition it recovers.');
    expect(screen.queryByText('The disposition was not saved')).toBeNull();
    view.unmount();
    ({ view, alert } = await saveAndReadAlert(() => refusal(422, 'RECOVERY_EXCEEDS_DISPOSITION', 'at most 1.2 t of this disposition is left to recover')));
    expect(alert).toHaveTextContent('More than is left to recover');
    expect(alert).toHaveTextContent('At most 1.2 t of this disposition is left to recover');
    view.unmount();
    ({ alert } = await saveAndReadAlert(() => refusal(400, 'VALIDATION_FAILED', 'Validation failed', [{ field: 'lotCode', message: 'lotCode must be shorter than or equal to 64 characters', constraint: 'maxLength' }])));
    expect(within(alert).getByTestId('field-messages')).toHaveTextContent('Lot number: Must be shorter than or equal to 64 characters');
    expect(alert.textContent).not.toMatch(/Lot code/i);
  });

  it('14 · "Open period" returns to the new row; navigation state round trip', async () => {
    let view = open();
    await form();
    toReview();
    record();
    expect(await screen.findByRole('status')).toHaveTextContent('Disposition recorded');
    fireEvent.click(screen.getByRole('button', { name: 'Open period' }));
    await waitFor(() => expect(probe().textContent).toBe(`${BACK}#disposition-d-new`));
    expect(probeState()).toEqual(ENTRY);
    await waitFor(() => expect(document.getElementById('disposition-d-new')).not.toBeNull());
    view.unmount();
    view = open();
    await form();
    fillValid();
    fireEvent.change(screen.getByLabelText('Produced from date'), { target: { value: '2026-10-26' } });
    fireEvent.change(screen.getByLabelText('Produced from time'), { target: { value: '08:00' } });
    fireEvent.change(screen.getByLabelText('Produced to date'), { target: { value: '2026-10-26' } });
    fireEvent.change(screen.getByLabelText('Produced to time'), { target: { value: '12:00' } });
    next();
    next();
    record();
    fireEvent.click(await screen.findByRole('button', { name: 'Open period' }));
    await waitFor(() => expect(probe().textContent).toBe(BACK));
    expect(probeState()).toEqual(ENTRY);
    view.unmount();
    openAt(ACTUALS, '?keep=scope');
    fireEvent.click(await screen.findByTestId('disposition-record'));
    await form();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(probeState()).toEqual(ENTRY));
  });

  it('15 · payload, validation and guard unchanged', async () => {
    let view = open();
    await form();
    fireEvent.change(screen.getByLabelText(/^Quantity \(t\)/), { target: { value: '0' } });
    next();
    expect(await screen.findByTestId('field-error-dispLot')).toBeInTheDocument();
    expect(screen.getByTestId('field-error-dispQuantity')).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
    fillValid();
    next();
    fireEvent.change(screen.getByRole('textbox', { name: 'Evidence' }), { target: { value: 'LIMS-1029-06' } });
    fireEvent.change(screen.getByLabelText('Note', { exact: true }), { target: { value: 'MFR above the prime grade' } });
    next();
    record();
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0].body).toEqual({
      unitId: 'u1', productId: 'prod-1', lotCode: 'L-1029-06', dispositionClass: 'downgrade', quantity: '0.25', uom: 't',
      productionStart: START, productionEnd: END, evidenceRef: 'LIMS-1029-06', reason: 'MFR above the prime grade',
    });
    view.unmount();
    view = open();
    await form();
    fireEvent.click(recoveryBox());
    await waitFor(() => expect(optionTexts('dispRecoveryOf')).toHaveLength(2));
    fireEvent.change(document.getElementById('dispRecoveryOf') as HTMLSelectElement, { target: { value: 'd-a' } });
    toReview();
    expect(screen.getByTestId('disposition-review')).toHaveTextContent('L-1027-02');
    record();
    await waitFor(() => expect(posts()).toHaveLength(2));
    expect(posts()[1].body).toEqual({
      unitId: 'u1', productId: 'prod-1', lotCode: 'L-1029-06', dispositionClass: 'recovered', quantity: '0.25', uom: 't',
      productionStart: START, productionEnd: END, recoveryOfId: 'd-a', remeasured: true,
    });
    view.unmount();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    open();
    await form();
    fireEvent.change(screen.getByLabelText(/^Lot number/), { target: { value: 'L-1029-07' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(confirm).toHaveBeenCalled();
    await waitFor(() => expect(probe().textContent).toBe(BACK));
    expect(probeState()).toEqual(ENTRY);
  });
});
