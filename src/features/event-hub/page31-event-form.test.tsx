import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';
import { actAs } from '@/test/acting-user';

const world = vi.hoisted(() => ({ event: null as unknown, periods: [] as unknown[], patch: vi.fn(), create: vi.fn() }));
const stub = (data: unknown) => ({ data, isLoading: false, isError: false, error: null, refetch: vi.fn() });

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('./event-hub-frame', () => ({ EventHubFrame: ({ children }: { children: ReactNode }) => children }));
vi.mock('./hooks/use-asset-options', () => ({ useAssetOptions: (unitIds: readonly string[]) => (unitIds.length > 0 ? [{ value: 'a1', label: 'Main drive and gearbox' }] : []) }));
vi.mock('@/features/ux-kit/labels/use-user-names', () => ({ useUserNames: () => ({ nameOf: (id: string) => ({ 'u-reza': 'Reza', 'u-farid': 'Farid' })[id] ?? 'Former user', isLoading: false }) }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: false, isDay: false, isLoading: false }) }));
vi.mock('@/api/v2/queries/failure-dictionary', () => ({
  useFailureDictionary: () => ({
    entries: [
      { kind: 'failure_mode', code: 'GEARBOX_FAILURE', name: 'Gearbox functional failure', isPending: false, equipmentClass: null },
      { kind: 'failure_mode', code: 'MECHANISM_PENDING', name: 'Investigation pending', isPending: true, equipmentClass: null },
    ],
  }),
}));
vi.mock('@/api/v2/queries/period-overview', () => ({ usePeriodSummaries: () => ({ data: { pages: [{ items: world.periods }] }, isLoading: false, isError: false, error: null, hasNextPage: false }) }));
vi.mock('@/api/v2/queries/production-events', async (original) => ({
  ...(await original<typeof import('@/api/v2/queries/production-events')>()),
  useProductionEvent: (id: string | null) => stub(id ? world.event : undefined),
  usePatchProductionEvent: () => ({ submit: world.patch, isPending: false }),
}));
vi.mock('@/api/v2/queries/event-commands', async (original) => ({ ...(await original<typeof import('@/api/v2/queries/event-commands')>()), useCreateProductionEvent: () => ({ submit: world.create, isPending: false }) }));
vi.mock('./use-event-hub-env', async (original) => ({
  ...(await original<typeof import('./use-event-hub-env')>()),
  useEventHubEnv: () => ({
    tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, unitsLoading: false, reasonCodes: [], allReasonCodes: [],
    units: [{ id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', siteId: null }], unitName: () => 'HDPE Extruder 1', unitCode: () => null, reasonName: () => 'MECH-GEARBOX · Gearbox failure',
  }),
}));

const { EventFormPage } = await import('./event-form-page');

const GEARBOX = {
  id: 'e1', unitId: 'u1', assetId: 'a1', startTime: '2026-10-17T04:30:00.000Z', endTime: '2026-10-17T05:30:00.000Z', isOpen: false, durationSeconds: 3600, elapsedSeconds: 3600,
  asOf: '2026-11-13T08:00:00.000Z', sourceKind: 'derived', source: 'State engine', rowVersion: 6, reasonCodeId: 'r-gear', description: 'Gearbox trip',
  sourceOwnedFields: ['startTime', 'endTime', 'durationSeconds', 'physicalType', 'scheduleClass', 'assetId', 'impactMode', 'failureMode', 'description'],
  overriddenFields: ['assetId', 'description', 'failureMode'],
  classification: { physicalType: 'downtime', scheduleClass: 'unplanned', oeeComponent: 'availability', impactMode: 'full_stop', impactFraction: null },
  states: { physical: 'closed', coding: 'coded', rca: 'none' },
  verification: { verifiedBy: 'u-reza', verifiedAt: '2026-10-17T06:35:00.000Z', validatedBy: 'u-farid', validatedAt: '2026-10-17T07:50:00.000Z' },
  failure: { severity: 'critical', failureMode: 'GEARBOX_FAILURE', maintainableItem: null, failureMechanism: null, failureCause: null, detectionMethod: null },
} as unknown as ProductionEventView;
const APPROVED = { periodId: 'p1', unitId: 'u1', planId: 'plan-1', localDate: '2026-10-17', shiftName: 'A', utcStart: '2026-10-17T02:30:00.000Z', utcEnd: '2026-10-17T10:30:00.000Z', workflowState: 'approved', isExcluded: false };

let client: QueryClient;
const open = (path: string) =>
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <UnsavedChangesDialogHost />
        <Link to="/elsewhere">Elsewhere link</Link>
        <Routes>
          <Route path="/events/new" element={<EventFormPage />} />
          <Route path="/events/:eventId/edit" element={<EventFormPage />} />
          <Route path="*" element={<p>Somewhere else</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  Object.assign(world, { event: GEARBOX, periods: [APPROVED] });
  world.patch.mockReset();
  world.create.mockReset();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-13T08:00:00.000Z') });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items: [], nextCursor: null }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
  actAs('production_engineer');
});
afterEach(() => {
  client.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const card = () => screen.getByRole('heading', { level: 2, name: 'Details' }).closest('section') as HTMLElement;
/** The titled parts (shared FormPart: a fieldset whose legend floats above its rule). */
const legends = () => Array.from(card().querySelectorAll('fieldset > legend.float-left')).map((legend) => legend.textContent);

describe('page 31: header and card', () => {
  it('header: eyebrow and title, no breadcrumb or description; the edit title in the short form', () => {
    const { unmount } = open('/events/new');
    const header = screen.getByRole('heading', { level: 1, name: 'New event' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Daily operations')).toBeInTheDocument();
    expect(within(header).queryByRole('navigation')).toBeNull();
    expect(header).not.toHaveTextContent(/server|Times on the plant clock/);
    unmount();
    open('/events/e1/edit');
    expect(screen.getByRole('heading', { level: 1, name: 'HDPE Extruder 1 · Stop from 17 Oct 08:00' })).toBeInTheDocument();
  });

  it('one card "Details" with its help last and the titled parts in order for a stop', () => {
    open('/events/new');
    expect(within(card()).getByRole('button', { name: 'About this card: Details' })).toBeInTheDocument();
    expect(legends()).toEqual(['Coding', 'Event', 'Time', 'Classification and impact', 'Origin', 'Failure detail (maintenance)', 'Description', 'Impacted periods']);
    const event = screen.getByTestId('part-event');
    const ids = Array.from(event.querySelectorAll('#unitId, #physicalType, #assetId')).map((node) => node.id);
    expect(ids).toEqual(['unitId', 'physicalType', 'assetId']);
    for (const select of Array.from(card().querySelectorAll('select'))) expect(select.className).toContain('h-10');
  });

  it('time part: the zone once, Now on the Start line, the start error on the date control', async () => {
    open('/events/new');
    const time = screen.getByTestId('part-time');
    expect(within(time).getAllByText('Plant clock (Asia/Tehran)')).toHaveLength(1);
    expect(card()).not.toHaveTextContent('Plant time (');
    expect(within(screen.getByTestId('field-startLocal')).getByTestId('now-startLocal')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByLabelText('Start date')).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByLabelText('Start date')).toHaveAccessibleDescription(/Enter the start time/);
  });

  it('empty choices, failure options, impacted periods before a unit', () => {
    open('/events/new');
    expect((document.getElementById('scheduleClass') as HTMLSelectElement).options[0].text).toBe('— from the reason code —');
    expect((document.getElementById('oeeComponent') as HTMLSelectElement).options[0].text).toBe('— from the reason code —');
    expect(card()).not.toHaveTextContent("Empty = the reason code's default");
    expect((document.getElementById('impactMode') as HTMLSelectElement).selectedOptions[0].text).toBe('— not stated (counts as stopping the unit) —');
    const modes = Array.from((document.getElementById('failureMode') as HTMLSelectElement).options).map((option) => option.text);
    expect(modes).toEqual(expect.arrayContaining(['GEARBOX_FAILURE · Gearbox functional failure', 'MECHANISM_PENDING · Investigation pending']));
    expect(screen.getByTestId('impacted-periods')).toHaveTextContent('Choose the unit and the start to see the periods this event touches.');
  });
});

describe('page 31: edit', () => {
  it('stored duration, source head and field hints, verification lines', () => {
    open('/events/e1/edit');
    expect(screen.getByTestId('server-duration')).toHaveTextContent('Stored duration: 1 h');
    expect(card()).not.toHaveTextContent(/server/i);
    expect(screen.getByTestId('form-source-badge')).toHaveTextContent('State engine');
    expect(screen.getByTestId('form-source-line')).toHaveTextContent('Changes to source fields are recorded as overrides of the source value.');
    expect(screen.queryByTestId('source-override-banner')).toBeNull();
    const hints = screen.getAllByTestId('source-owned-hint').map((hint) => hint.textContent);
    expect(hints).toContain('From State engineOverride…');
    expect(hints).toContain('Already overridden · source State engineOverride…');
    expect((document.getElementById('scheduleClass') as HTMLSelectElement).options[0].text).not.toBe('— from the reason code —');
    expect(within(screen.getByTestId('part-coding')).getByTestId('coding-verified-line')).toHaveTextContent('Coding verified by Reza, 17 Oct 10:05 · changing the coding, class, impact, origin or times clears the verification');
    expect(within(screen.getByTestId('failure-fields')).getByTestId('failure-validated-line')).toHaveTextContent('Failure detail validated by Farid, 17 Oct 11:20 · changing it clears the validation');
  });

  it('impacted periods: short label and span, workflow badge, the approved note; none for draft periods', () => {
    const { unmount } = open('/events/e1/edit');
    const period = screen.getByTestId('impacted-period');
    expect(period).toHaveTextContent('17 Oct · Shift A');
    expect(period).toHaveTextContent('06:00–14:00');
    expect(within(period).getByTestId('impacted-period-workflow')).toHaveTextContent('Approved');
    expect(screen.getByTestId('impacted-periods-note')).toHaveTextContent('Saving can change approved or in-review accounting:');
    unmount();
    world.periods = [{ ...APPROVED, workflowState: 'draft', isExcluded: true }];
    open('/events/e1/edit');
    expect(screen.queryByTestId('impacted-periods-note')).toBeNull();
    expect(within(screen.getByTestId('impacted-period')).getByText('Excluded')).toHaveAttribute('data-tone', 'neutral');
  });

  it('nothing to save: a line, no request, still on the page', async () => {
    open('/events/e1/edit');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByTestId('nothing-to-save')).toHaveTextContent('Nothing has changed, so there is nothing to save. A reason for the change is saved only with a change.');
    expect(world.patch).not.toHaveBeenCalled();
  });

  it('foot: Save, Keep draft and close, Discard; Discard asks', async () => {
    open('/events/e1/edit');
    const buttons = within(card()).getAllByRole('button').map((button) => button.textContent);
    const at = (name: string) => buttons.indexOf(name);
    expect(at('Save')).toBeLessThan(at('Keep draft and close'));
    expect(at('Keep draft and close')).toBeLessThan(at('Discard'));
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(await screen.findByText('Discard your changes?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Discard changes' })).toBeInTheDocument();
  });

  it('leave with edits: the draft prompt; no edits, no prompt', async () => {
    vi.useRealTimers();
    open('/events/new');
    await userEvent.type(document.getElementById('description') as HTMLElement, 'x');
    await userEvent.click(screen.getByRole('link', { name: 'Elsewhere link' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('This event is not saved yet.');
    expect(within(dialog).getByRole('button', { name: 'Stay on this page' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Leave, keep the draft' })).toBeInTheDocument();
  });
});
