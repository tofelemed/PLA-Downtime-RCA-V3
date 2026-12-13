import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { StaleRevisionError, V2ApiError } from '@/api/v2/errors';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';
import { actAs } from '@/test/acting-user';
import { EMPTY_FORM, type EventFormValues } from './model/event-form';
import { draftKey, draftStore } from './model/event-draft';

const world = vi.hoisted(() => ({ event: null as unknown, periods: [] as unknown[], patch: vi.fn(), create: vi.fn(), dictionary: null as unknown }));
const stub = (data: unknown) => ({ data, isLoading: false, isError: false, error: null, refetch: vi.fn() });

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('./event-hub-frame', () => ({ EventHubFrame: ({ children }: { children: ReactNode }) => children }));
vi.mock('./hooks/use-asset-options', () => ({ useAssetOptions: (unitIds: readonly string[]) => (unitIds.length > 0 ? [{ value: 'a1', label: 'Main drive and gearbox' }] : []) }));
vi.mock('@/features/ux-kit/labels/use-user-names', () => ({ useUserNames: () => ({ nameOf: (id: string) => ({ 'u-reza': 'Reza', 'u-farid': 'Farid' })[id] ?? 'Former user', isLoading: false }) }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: false, anyDeclared: false, isDay: false, isLoading: false }) }));
vi.mock('@/api/v2/queries/failure-dictionary', () => ({ useFailureDictionary: () => world.dictionary }));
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
    units: [{ id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', siteId: null }], unitName: () => 'HDPE Extruder 1', unitCode: () => null, reasonName: () => 'Gearbox failure · MECH-GEARBOX',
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
const DICTIONARY = {
  entries: [
    { kind: 'failure_mode', code: 'GEARBOX_FAILURE', name: 'Gearbox functional failure', isPending: false, equipmentClass: null },
    { kind: 'failure_mode', code: 'MECHANISM_PENDING', name: 'Investigation pending', isPending: true, equipmentClass: null },
  ],
  isLoading: false,
  error: null,
  refetch: vi.fn(),
};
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
  Object.assign(world, { event: GEARBOX, periods: [APPROVED], dictionary: DICTIONARY });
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

const steps = () => screen.getByTestId('event-steps');
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
const nextTimes = (count: number) => Array.from({ length: count }).forEach(next);
const save = () => fireEvent.click(screen.getByRole('button', { name: /^(Save|Create event)$/ }));
const chooseType = (type: string) => fireEvent.change(document.getElementById('physicalType') as HTMLElement, { target: { value: type } });
const writeCodingNote = () => fireEvent.change(document.getElementById('codingNote') as HTMLElement, { target: { value: 'Seal checked' } });
const envelope = (code: string, message: string) => ({ code, message, correlationId: null, retryable: false });
const sectionTitles = () => within(steps()).getAllByTestId('step-section-title').map((title) => title.textContent);
/** A new event whose first two steps are filled (a stored draft of this user, restored on open). */
const openNewWith = (values: Partial<EventFormValues>) => {
  const filled = { ...EMPTY_FORM, unitId: 'u1', startLocal: '2026-11-13T09:00', ...values };
  draftStore.write(draftKey('user-1', 'tenant-a', null), { baseRevision: null, initial: EMPTY_FORM, values: filled });
  return open('/events/new');
};

describe('page 31: header and steps', () => {
  it('header: the parent link above the title, no "?"; the edit title in the short form', () => {
    const { unmount } = open('/events/new');
    const header = screen.getByRole('heading', { level: 1, name: 'New event' }).closest('header') as HTMLElement;
    expect(within(header).getByTestId('page-parent')).toHaveTextContent('Event Hub');
    expect(screen.queryByRole('button', { name: /About this card/ })).toBeNull();
    unmount();
    open('/events/e1/edit');
    // fix round 31.7: non-breaking spaces inside the date, so it never breaks at 390
    expect(screen.getByRole('heading', { level: 1, name: 'HDPE Extruder 1 · Stop from 17 Oct 08:00' })).toBeInTheDocument();
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Event');
  });

  it('five steps; the first holds unit, type and asset at their own widths, without hints', () => {
    open('/events/new');
    const labels = within(screen.getByTestId('step-indicator')).getAllByRole('button').map((step) => step.textContent);
    expect(labels).toEqual(['1Event', '2Time', '3Details', '4Reason', '5Review']);
    const ids = Array.from(screen.getByTestId('part-event').querySelectorAll('select')).map((node) => node.id);
    expect(ids).toEqual(['unitId', 'physicalType', 'assetId']);
    for (const select of Array.from(steps().querySelectorAll('select'))) {
      expect(select.className).toContain('h-8');
      expect(select.parentElement).toHaveClass('sm:w-60');
    }
    expect(steps()).not.toHaveTextContent(/Choose the unit first|Equipment of this unit/);
  });

  it('Next checks the step: the unit message lands on its field and the step stays', () => {
    open('/events/new');
    next();
    expect(document.getElementById('unitId')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('error-unitId')).toHaveTextContent('Choose a unit');
    fireEvent.change(document.getElementById('unitId') as HTMLElement, { target: { value: 'u1' } });
    next();
    expect(screen.getByTestId('part-time')).toBeInTheDocument();
  });

  it('time: "Time · Plant clock (zone)" once, Now on the Start line, the start message on the date control', async () => {
    open('/events/new');
    fireEvent.change(document.getElementById('unitId') as HTMLElement, { target: { value: 'u1' } });
    next();
    const time = screen.getByTestId('part-time');
    expect(within(time).getAllByText('· Plant clock (Asia/Tehran)')).toHaveLength(1);
    expect(within(screen.getByTestId('field-startLocal')).getByTestId('now-startLocal')).toBeInTheDocument();
    next();
    await waitFor(() => expect(screen.getByLabelText('Start date')).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByLabelText('Start date')).toHaveAccessibleDescription(/Enter the start time/);
    fireEvent.click(screen.getByTestId('now-startLocal'));
    next();
    expect(screen.getByTestId('part-classification')).toBeInTheDocument();
  });

  it('details of a stop: classification, origin, failure detail; empty choices and failure options', () => {
    openNewWith({});
    nextTimes(2);
    expect(sectionTitles()).toEqual(['Classification', 'Origin', 'Failure detail']);
    expect((document.getElementById('scheduleClass') as HTMLSelectElement).options[0].text).toBe('— from the reason code —');
    expect((document.getElementById('oeeComponent') as HTMLSelectElement).options[0].text).toBe('— from the reason code —');
    expect((document.getElementById('impactMode') as HTMLSelectElement).selectedOptions[0].text).toBe('— not stated (counts as stopping the unit) —');
    const modes = Array.from((document.getElementById('failureMode') as HTMLSelectElement).options).map((option) => option.text);
    expect(modes).toEqual(expect.arrayContaining(['Gearbox functional failure · GEARBOX_FAILURE', 'Investigation pending · MECHANISM_PENDING']));
  });

  it('reason, then a short review with the impacted periods; Create event saves and the result offers Open event and New event', async () => {
    world.create.mockResolvedValue({ ...GEARBOX, id: 'e9' });
    openNewWith({});
    nextTimes(2);
    next();
    expect(sectionTitles()).toEqual(['Reason', 'Description']);
    expect(screen.getByLabelText('Coding note')).not.toHaveAccessibleDescription();
    next();
    const facts = within(screen.getByTestId('review-facts')).getAllByRole('term').map((term) => term.textContent);
    expect(facts).toEqual(['Unit', 'Type', 'Asset', 'Start', 'End', 'Reason']);
    expect(screen.getByTestId('review-facts')).toHaveTextContent('Ongoing');
    expect(screen.getByTestId('impacted-period')).toHaveTextContent('17 Oct · Shift A');
    save();
    const result = await screen.findByTestId('step-result-success');
    expect(result).toHaveTextContent('Event created');
    expect(world.create).toHaveBeenCalledTimes(1);
    expect(within(result).getAllByRole('button').map((button) => button.textContent)).toEqual(['Open event', 'New event']);
    expect(screen.queryByRole('button', { name: 'Keep draft and close' })).toBeNull();
    fireEvent.click(within(result).getByRole('button', { name: 'Open event' }));
    expect(await screen.findByText('Somewhere else')).toBeInTheDocument();
  });
});

describe('page 31: edit', () => {
  it('time as labels: Start, End, Stored duration; the OT source badge; no source rule line', () => {
    open('/events/e1/edit');
    next();
    expect(screen.getByTestId('part-time')).toHaveTextContent('Time· Plant clock (Asia/Tehran)');
    // fix round 31.5: "Stored duration" is the source interval's third fact, not a sentence under it
    const interval = screen.getByTestId('source-interval');
    expect(Array.from(interval.querySelectorAll('dt')).map((dt) => dt.textContent)).toEqual(['Start', 'End', 'Stored duration']);
    expect(within(interval).getByTestId('source-interval-start')).toHaveTextContent('17 Oct 08:00');
    const stored = within(interval).getByText('Stored duration').nextElementSibling as HTMLElement;
    expect(stored.tagName).toBe('DD');
    expect(stored).toHaveTextContent(/^1 h$/);
    expect(screen.getByTestId('form-source-badge')).toHaveTextContent('Unit state');
    expect(document.body).not.toHaveTextContent(/Changes to source fields|recorded as an override|server/);
  });

  it('a feed from MQTT is named OT', () => {
    world.event = { ...GEARBOX, sourceKind: 'source', source: 'MQTT' };
    open('/events/e1/edit');
    expect(screen.getByTestId('form-source-badge')).toHaveTextContent(/^OT$/);
  });

  it('one Override per section, at the end of its label; it unlocks that section only', () => {
    open('/events/e1/edit');
    const event = screen.getByTestId('part-event');
    expect(within(event).getAllByRole('button', { name: 'Override' })).toHaveLength(1);
    expect(within(event).getByRole('button', { name: 'Override' })).toHaveAttribute('title', 'Unlock Type, Asset (from Unit state) · already overridden: Asset');
    expect(screen.getByLabelText('Asset')).toBeDisabled();
    expect(screen.getByLabelText('Type')).toBeDisabled();
    fireEvent.click(within(event).getByRole('button', { name: 'Override' }));
    expect(screen.getByLabelText('Asset')).toBeEnabled();
    expect(screen.getByLabelText('Type')).toBeEnabled();
    expect(within(event).queryByRole('button', { name: 'Override' })).toBeNull();
    nextTimes(2);
    expect(within(screen.getByTestId('part-classification')).getAllByRole('button', { name: 'Override' })).toHaveLength(1);
    expect(within(screen.getByTestId('failure-fields')).getAllByRole('button', { name: 'Override' })).toHaveLength(1);
    expect(screen.getByLabelText('Schedule class')).toBeDisabled();
    expect((document.getElementById('scheduleClass') as HTMLSelectElement).options[0].text).not.toBe('— from the reason code —');
    expect(within(screen.getByTestId('failure-fields')).getByTestId('failure-validated-line')).toHaveAccessibleName(/^Failure detail validated by Farid, 17\sOct\s11:20 · changing it clears the validation$/);
    next();
    expect(within(screen.getByTestId('part-description')).getAllByRole('button', { name: 'Override' })).toHaveLength(1);
    expect(within(screen.getByTestId('part-coding')).getByTestId('coding-verified-line')).toHaveAccessibleName(/^Coding verified by Reza, 17\sOct\s10:05 · changing the coding, class, impact, origin or times clears the verification$/);
  });

  it('impacted periods: short label and span, workflow badge, the approved note; none for draft periods', () => {
    const { unmount } = open('/events/e1/edit');
    nextTimes(4);
    const period = screen.getByTestId('impacted-period');
    expect(period).toHaveTextContent('17 Oct · Shift A');
    expect(period).toHaveTextContent('06:00–14:00');
    expect(within(period).getByTestId('impacted-period-workflow')).toHaveTextContent('Approved');
    expect(screen.getByTestId('impacted-periods-note')).toHaveTextContent('Saving can change approved or in-review accounting:');
    unmount();
    world.periods = [{ ...APPROVED, workflowState: 'draft', isExcluded: true }];
    open('/events/e1/edit');
    nextTimes(4);
    expect(screen.queryByTestId('impacted-periods-note')).toBeNull();
    expect(within(screen.getByTestId('impacted-period')).getByText('Excluded')).toHaveAttribute('data-tone', 'neutral');
  });

  it('nothing to save: a line, no request, still on the review', async () => {
    open('/events/e1/edit');
    nextTimes(4);
    save();
    expect(await screen.findByTestId('nothing-to-save')).toHaveTextContent('Nothing has changed, so there is nothing to save.');
    expect(world.patch).not.toHaveBeenCalled();
  });

  it('page actions top right: Keep draft and close, Discard; Discard asks', async () => {
    open('/events/e1/edit');
    const header = screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;
    expect(within(header).getAllByRole('button').map((button) => button.textContent)).toEqual(['Keep draft and close', 'Discard']);
    fireEvent.click(within(header).getByRole('button', { name: 'Discard' }));
    expect(await screen.findByText('Discard your changes?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Discard changes' })).toBeInTheDocument();
  });

  it('leave with edits: the draft prompt', async () => {
    vi.useRealTimers();
    open('/events/new');
    await userEvent.selectOptions(document.getElementById('unitId') as HTMLElement, 'u1');
    await userEvent.click(screen.getByRole('link', { name: 'Elsewhere link' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('This event is not saved yet.');
    expect(within(dialog).getByRole('button', { name: 'Stay on this page' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Leave, keep the draft' })).toBeInTheDocument();
  });
});

describe('page 31: failure dictionary states (fix round 31.6)', () => {
  it('while the dictionary loads: the selects are disabled with the loading line, never free text', () => {
    world.dictionary = { ...DICTIONARY, entries: [], isLoading: true };
    openNewWith({});
    nextTimes(2);
    const failure = screen.getByTestId('failure-fields');
    const mode = document.getElementById('failureMode') as HTMLSelectElement;
    expect(mode.tagName).toBe('SELECT');
    expect(mode).toBeDisabled();
    expect(within(failure).getByText('Loading the failure dictionary…')).toBeInTheDocument();
    expect(mode).toHaveAccessibleDescription(/Loading the failure dictionary…/);
    expect(within(failure).queryByPlaceholderText(/^e\.g\./)).toBeNull();
    expect(document.getElementById('failureSeverity')).toBeEnabled();
  });

  it('a failed dictionary: the error with Retry, the selects disabled, no free text', () => {
    world.dictionary = { ...DICTIONARY, entries: [], error: new V2ApiError(500, envelope('INTERNAL', 'boom')) };
    openNewWith({});
    nextTimes(2);
    const failure = screen.getByTestId('failure-fields');
    expect(document.getElementById('failureMode')).toBeDisabled();
    expect(within(failure).queryByPlaceholderText(/^e\.g\./)).toBeNull();
    fireEvent.click(within(failure).getByRole('button', { name: 'Retry' }));
    expect(DICTIONARY.refetch).toHaveBeenCalled();
  });

  it('a dictionary that answered empty: free text', () => {
    world.dictionary = { ...DICTIONARY, entries: [] };
    openNewWith({});
    nextTimes(2);
    expect((document.getElementById('failureMode') as HTMLElement).tagName).toBe('INPUT');
    expect(within(screen.getByTestId('failure-fields')).queryByText('Loading the failure dictionary…')).toBeNull();
  });
});

describe('page 31: refusal, conflict and invalid fields (fix round 31.8)', () => {
  it('a refusal: the result in the events’ words with Back to the steps; no conflict dialog', async () => {
    world.patch.mockRejectedValue(new V2ApiError(422, envelope('IN_FUTURE', 'startTime is in the future')));
    open('/events/e1/edit');
    nextTimes(3);
    writeCodingNote();
    next();
    save();
    const result = await screen.findByTestId('step-result-error');
    expect(result).toHaveTextContent('The time is in the future');
    expect(result).toHaveTextContent('Enter a start and an end up to now; record a stop once it has started.');
    expect(screen.queryByTestId('conflict-dialog')).toBeNull();
    fireEvent.click(within(result).getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('step-indicator')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('a conflict: the revisions in words, then Field · Stored now · Yours with "Not stated"', async () => {
    world.patch.mockRejectedValue(new StaleRevisionError(envelope('STALE_REVISION', 'stale'), 7));
    open('/events/e1/edit');
    nextTimes(3);
    writeCodingNote();
    next();
    world.event = { ...GEARBOX, rowVersion: 7 };
    save();
    const dialog = await screen.findByTestId('conflict-dialog');
    expect(dialog).toHaveTextContent('You started from revision 6; it is now at revision 7. Review before saving.');
    expect(within(dialog).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Field', 'Stored now', 'Yours']);
    const row = within(dialog).getByText('Coding note').closest('tr') as HTMLElement;
    expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['Coding note', 'Not stated', 'Seal checked']);
    expect(dialog).not.toHaveTextContent(/server|theirs|Mine/i);
  });

  it('invalid impact %, quantity and declared fields: aria-invalid (the danger border) and the message as description', async () => {
    const { unmount } = openNewWith({ impactMode: 'fractional' });
    nextTimes(3);
    await waitFor(() => expect(document.getElementById('impactPercent')).toHaveAttribute('aria-invalid', 'true'));
    expect(document.getElementById('impactPercent')).toHaveAccessibleDescription(/Enter the share of output lost/);
    unmount();
    window.localStorage.clear();
    const output = openNewWith({ physicalType: 'production_output' });
    nextTimes(3);
    await waitFor(() => expect(document.getElementById('quantity')).toHaveAttribute('aria-invalid', 'true'));
    expect(document.getElementById('quantity')).toHaveAccessibleDescription(/Enter a non-negative output quantity/);
    expect(document.getElementById('quantityUom')).toHaveAttribute('aria-invalid', 'true');
    output.unmount();
    window.localStorage.clear();
    const loss = openNewWith({ physicalType: 'production_loss' });
    nextTimes(2);
    await waitFor(() => expect(screen.getByLabelText('End (empty = still ongoing) date')).toHaveAttribute('aria-invalid', 'true'));
    loss.unmount();
    window.localStorage.clear();
    openNewWith({ physicalType: 'production_loss', endLocal: '2026-11-13T10:00' });
    nextTimes(3);
    await waitFor(() => expect(document.getElementById('declaredShortfall')).toHaveAttribute('aria-invalid', 'true'));
    expect(document.getElementById('declaredShortfall')).toHaveAccessibleDescription(/Enter the shortfall in tonnes/);
  });
});

describe('page 31: other kinds (fix round 31.8)', () => {
  it('a quality loss: its quantity section in Details, no stop sections', () => {
    open('/events/new');
    chooseType('quality_loss');
    fireEvent.change(document.getElementById('unitId') as HTMLElement, { target: { value: 'u1' } });
    next();
    fireEvent.click(screen.getByTestId('now-startLocal'));
    next();
    expect(sectionTitles()).toEqual(['Classification', 'Off-spec product']);
    expect(document.getElementById('quantity')?.closest('.sm\\:w-32')).not.toBeNull();
  });
});
