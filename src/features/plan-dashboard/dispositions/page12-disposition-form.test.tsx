import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
const FOLLOWING = Node.DOCUMENT_POSITION_FOLLOWING;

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
const band = () => screen.getByRole('group', { name: 'Period' });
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

function fillValid() {
  fireEvent.change(screen.getByLabelText(/^Lot number/), { target: { value: 'L-1029-06' } });
  fireEvent.change(screen.getByLabelText(/^Quantity \(t\)/), { target: { value: '0.25' } });
}

async function saveAndReadAlert(post: Server['post']) {
  server.post = post;
  const view = open();
  await form();
  fillValid();
  fireEvent.click(screen.getByTestId('disposition-save'));
  const alert = await screen.findByRole('alert');
  return { view, alert };
}

describe('page 12 — Record a product disposition', () => {
  beforeEach(() => {
    server = install();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    actAs('SuperAdmin');
  });

  it('1 · header is eyebrow and title only', async () => {
    const view = open();
    await form();
    await within(band()).findByText('HDPE Extruder 1');
    const h1 = screen.getByRole('heading', { level: 1, name: 'Record a product disposition' });
    expect(screen.getByText('Production loss analysis')).toBeInTheDocument();
    expect(document.querySelector('nav[aria-label="Breadcrumb"]')).toBeNull();
    for (const link of screen.getAllByRole('link')) expect(h1.compareDocumentPosition(link) & FOLLOWING).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Asia\/Tehran|\+03:30|→/);
    expect(document.body.textContent).not.toContain('A Quality / Lab approver');
    await waitFor(() => expect(document.title.startsWith('Production loss analysis · Record a product disposition')).toBe(true));
    view.unmount();
    open(CORRECT);
    await form();
    expect(screen.getByRole('heading', { level: 1, name: 'Correct a product disposition' })).toBeInTheDocument();
  });

  it('2 · the band names the period once, read-only, with its unit', async () => {
    open();
    await form();
    expect(band()).toHaveAttribute('data-testid', 'disposition-band');
    const period = within(band()).getByTestId('disposition-period');
    expect(period.textContent).toBe('29 Oct · Day');
    expect(period).toHaveAttribute('aria-readonly', 'true');
    expect(period).toHaveAccessibleName('Period');
    expect(await within(band()).findByText('HDPE Extruder 1')).toBeInTheDocument();
    expect(within(band()).queryByRole('combobox')).toBeNull();
    expect(within(band()).queryByRole('button')).toBeNull();
    expect(within(band()).queryByRole('link')).toBeNull();
  });

  it('3 · without the form the band end is the way back', async () => {
    let view = open();
    await form();
    const back = screen.getAllByRole('link').filter((link) => link.getAttribute('href') === BACK);
    expect(back).toHaveLength(1);
    expect(back[0]).toHaveAccessibleName('Cancel');
    view.unmount();
    actAs('viewer', 'vic');
    view = open();
    expect(await screen.findByText(NO_ACCESS)).toBeInTheDocument();
    expect(screen.queryByTestId('disposition-form')).toBeNull();
    const exit = within(band()).getByRole('link', { name: 'Actuals & quality' });
    expect(exit).toHaveAttribute('href', BACK);
    expect(exit.querySelector('[data-exit-glyph]')).toHaveAttribute('aria-hidden', 'true');
    fireEvent.click(exit);
    expect(probe().textContent).toBe(BACK);
    expect(probeState()).toEqual(ENTRY);
    view.unmount();
    actAs('production_engineer', 'leila');
    open('?keep=scope&supersedes=d-x');
    expect(await screen.findByText(CANNOT)).toBeInTheDocument();
    expect(within(band()).getByRole('link', { name: 'Actuals & quality' })).toHaveAttribute('href', BACK);
  });

  it('4 · declared note only on declared periods', async () => {
    let view = open();
    const note = await screen.findByTestId('disposition-declared-note');
    expect(note).toHaveAttribute('role', 'status');
    expect(note.textContent).toMatch(/^Declared basis:/);
    expect(note).toHaveTextContent('the statement takes its actual from the production loss event, not from the measured actuals this disposition reclassifies.');
    expect(note.querySelector('svg')).not.toBeNull();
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

  it('5 · one help button opens the form’s help', async () => {
    const user = userEvent.setup();
    let view = open();
    await form();
    const buttons = screen.getAllByRole('button', { name: /^About this card/ });
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveAccessibleName('About this card: Product disposition');
    await user.click(buttons[0]);
    const dialog = screen.getByRole('dialog', { name: 'About product dispositions' });
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['What it does', 'Fields', 'Who decides', 'When it is refused', 'Declared periods']);
    expect(dialog).toHaveTextContent('who is not you');
    expect(dialog).toHaveTextContent('Accepted rework is not good output');
    expect(dialog).toHaveTextContent('not the statement’s “Verified recovery”');
    expect(dialog).not.toHaveTextContent('stays in force until the correction is approved');
    view.unmount();
    view = open(CORRECT);
    await form();
    await user.click(screen.getByRole('button', { name: 'About this card: Product disposition' }));
    expect(screen.getByRole('dialog', { name: 'About product dispositions' })).toHaveTextContent('stays in force until the correction is approved');
  });

  it('6 · three titled parts in order; the interval pair together in every mode', async () => {
    open();
    const card = await form();
    const parts = ['Lot', 'Production interval', 'Evidence (optional)'].map((name) => within(card).getByRole('group', { name }));
    expect(parts[0].compareDocumentPosition(parts[1]) & FOLLOWING).toBeTruthy();
    expect(parts[1].compareDocumentPosition(parts[2]) & FOLLOWING).toBeTruthy();
    for (const id of ['dispProduct', 'dispLot', 'dispRecovery', 'dispClass', 'dispQuantity']) expect(parts[0]).toContainElement(document.getElementById(id));
    const intervalGroups = () => within(parts[1]).getAllByRole('group').map((g) => g.querySelector('legend > span')?.firstChild?.textContent);
    expect(intervalGroups()).toEqual(['Produced from', 'Produced to']);
    expect(within(parts[2]).getByRole('group', { name: 'Lab released' })).toBeInTheDocument();
    for (const id of ['dispEvidence', 'dispReason']) expect(parts[2]).toContainElement(document.getElementById(id));
    expect(document.getElementById('dispReason')?.parentElement).toHaveClass('sm:col-span-2');
    fireEvent.click(recoveryBox());
    for (const id of ['dispRecoveryOf', 'dispRemeasured', 'dispQuantity']) expect(parts[0]).toContainElement(document.getElementById(id));
    expect(intervalGroups()).toEqual(['Produced from', 'Produced to']);
  });

  it('7 · selects share the inputs’ height', async () => {
    open();
    await form();
    for (const id of ['dispProduct', 'dispClass']) expect(document.getElementById(id)).toHaveClass('h-10');
    fireEvent.click(recoveryBox());
    expect(document.getElementById('dispRecoveryOf')).toHaveClass('h-10');
  });

  it('8 · labels name the field only', async () => {
    open();
    await form();
    expect(recoveryBox()).toBeInTheDocument();
    expect(screen.getByLabelText('Evidence', { exact: true })).toHaveAttribute('placeholder', 'Lab certificate or sample number');
    expect(screen.getByLabelText('Note', { exact: true }).tagName).toBe('TEXTAREA');
    expect(screen.getByRole('group', { name: 'Lab released' })).toBeInTheDocument();
    fireEvent.click(recoveryBox());
    expect(screen.getByRole('checkbox', { name: 'Reprocessed through this unit’s production meter' })).toBeChecked();
    const text = document.body.textContent ?? '';
    expect(text.match(/\(optional\)/g)).toHaveLength(1);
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
    expect(screen.getByTestId('disposition-save')).toBeDisabled();
    expect(screen.getByTestId('disposition-save')).toHaveAccessibleDescription('No product in this period to record.');
    view.unmount();
    server.slices = [sliceOf('s1', 'prod-1')];
    server.post = () => new Promise<Response>(() => undefined);
    view = open();
    await form();
    fillValid();
    fireEvent.click(screen.getByTestId('disposition-save'));
    await waitFor(() => expect(screen.getByTestId('disposition-save')).toHaveTextContent('Recording…'));
    expect(screen.getByTestId('disposition-save')).toBeDisabled();
    view.unmount();
    open(CORRECT);
    await form();
    fireEvent.click(screen.getByTestId('disposition-save'));
    await waitFor(() => expect(screen.getByTestId('disposition-save')).toHaveTextContent('Proposing…'));
    expect(screen.getByTestId('disposition-save')).toBeDisabled();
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
    expect(optionTexts('dispRecoveryOf')).toEqual(['— choose the original disposition —', 'L-1027-02 · Downgrade / off-grade (sold at a discount) · 2.00 t']);
  });

  it('11 · each product once', async () => {
    server.slices = [sliceOf('s1', 'prod-1'), sliceOf('s2', 'prod-2'), sliceOf('s3', 'prod-1')];
    open();
    await form();
    await waitFor(() => expect(optionTexts('dispProduct')).toEqual(['HDPE grade A', 'HDPE grade B']));
  });

  it('12 · loading and errors keep the band and offer Retry', async () => {
    server.period = () => new Promise<Response>(() => undefined);
    let view = open();
    expect(await within(band()).findByRole('status')).toHaveAccessibleName('Loading the period');
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(within(band()).queryByRole('link')).toBeNull();
    view.unmount();
    server.period = () => serverError();
    view = open();
    const retry = await screen.findByRole('button', { name: 'Retry' });
    expect(within(band()).getByRole('link', { name: 'Actuals & quality' })).toHaveAttribute('href', BACK);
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

  it('14 · return to the new row; navigation state round trip', async () => {
    let view = open();
    await form();
    fillValid();
    fireEvent.click(screen.getByTestId('disposition-save'));
    await waitFor(() => expect(probe().textContent).toBe(`${BACK}#disposition-d-new`));
    expect(probeState()).toEqual(ENTRY);
    await waitFor(() => expect(document.getElementById('disposition-d-new')).not.toBeNull());
    view.unmount();
    view = open();
    await form();
    fillValid();
    fireEvent.change(screen.getByLabelText('Produced from date'), { target: { value: '2026-10-26' } });
    fireEvent.blur(screen.getByLabelText('Produced from date'));
    fireEvent.change(screen.getByLabelText('Produced from time'), { target: { value: '08:00' } });
    fireEvent.blur(screen.getByLabelText('Produced from time'));
    fireEvent.change(screen.getByLabelText('Produced to date'), { target: { value: '2026-10-26' } });
    fireEvent.blur(screen.getByLabelText('Produced to date'));
    fireEvent.change(screen.getByLabelText('Produced to time'), { target: { value: '12:00' } });
    fireEvent.blur(screen.getByLabelText('Produced to time'));
    fireEvent.click(screen.getByTestId('disposition-save'));
    await waitFor(() => expect(probe().textContent).toBe(BACK));
    expect(probeState()).toEqual(ENTRY);
    view.unmount();
    view = open();
    await form();
    fireEvent.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(probe().textContent).toBe(BACK);
    expect(probeState()).toEqual(ENTRY);
    view.unmount();
    openAt(ACTUALS, '?keep=scope');
    fireEvent.click(await screen.findByTestId('disposition-record'));
    await form();
    fireEvent.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(probeState()).toEqual(ENTRY);
  });

  it('15 · payload, validation and guard unchanged', async () => {
    let view = open();
    await form();
    fireEvent.change(screen.getByLabelText(/^Quantity \(t\)/), { target: { value: '0' } });
    fireEvent.click(screen.getByTestId('disposition-save'));
    expect(await screen.findByTestId('field-error-dispLot')).toBeInTheDocument();
    expect(screen.getByTestId('field-error-dispQuantity')).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
    fillValid();
    fireEvent.change(screen.getByLabelText('Evidence', { exact: true }), { target: { value: 'LIMS-1029-06' } });
    fireEvent.change(screen.getByLabelText('Note', { exact: true }), { target: { value: 'MFR above the prime grade' } });
    fireEvent.click(screen.getByTestId('disposition-save'));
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
    fillValid();
    fireEvent.click(screen.getByTestId('disposition-save'));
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
    fireEvent.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(confirm).toHaveBeenCalled();
    expect(probe().textContent).toBe(BACK);
    expect(probeState()).toEqual(ENTRY);
  });
});
