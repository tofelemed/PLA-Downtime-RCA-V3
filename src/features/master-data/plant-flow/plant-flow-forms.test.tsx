import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { FlowRouteDialog } = await import('./flow-route-dialog');
const { BufferLevelDialog } = await import('./buffer-level-dialog');
const { BufferLevelsSection } = await import('./buffer-levels-section');
const { PlantFlowPage } = await import('./plant-flow-page');

const TZ = 'Asia/Tehran';
const UNITS = [{ value: 'u1', label: 'Reactor' }, { value: 'u2', label: 'Extruder' }];

const ROUTE = { id: 'fr1', fromUnitId: 'u1', toUnitId: 'u2', routeRole: 'feed', state: 'draft', effectiveFrom: '2026-10-01T02:30:00.000Z', effectiveTo: null, rowVersion: 1 };
const APPROVED = { ...ROUTE, id: 'fr2', state: 'approved' };
/** the required fields' labels carry the required mark (page 48 rulings 21, 22) */
const FROM = /^From unit \(supplies\)/;
const TO = /^To unit \(is supplied\)/;
const bufferSelect = () => screen.getByRole('combobox', { name: /^Buffer/ });
const LEVEL = { id: 'bl1', fromUnitId: 'u1', toUnitId: 'u2', observedAt: '2026-10-01T02:30:00.000Z', level: '60', uom: 't', source: 'manual' };

describe('plant flow save feedback (DECISIONS 2026-10-22)', () => {
  let reply: (call: V2Call) => Response | undefined;
  const wrap = (node: ReactNode) =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <MemoryRouter>{node}</MemoryRouter>
      </QueryClientProvider>,
    );

  beforeEach(() => {
    actAs('SuperAdmin');
    toast.mockReset();
    reply = () => undefined;
    stubV2Fetch((call) => reply(call));
  });
  afterEach(() => vi.unstubAllGlobals());

  const fillRoute = () => {
    fireEvent.change(screen.getByLabelText(FROM), { target: { value: 'u1' } });
    fireEvent.change(screen.getByLabelText(TO), { target: { value: 'u2' } });
    fireEvent.change(screen.getByLabelText('Effective from date'), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByLabelText('Effective from time'), { target: { value: '06:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add draft route' }));
  };

  it('an added route ends in a toast and the dialog closes', async () => {
    reply = (call) => (call.method === 'POST' ? jsonResponse(201, ROUTE) : undefined);
    const onDone = vi.fn();
    wrap(<FlowRouteDialog unitOptions={UNITS} timezone={TZ} onDone={onDone} />);
    fillRoute();
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ title: 'Draft route added' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('a refused route is the red alert at the top of the dialog form, the input kept, no toast', async () => {
    reply = (call) => (call.method === 'POST' ? jsonResponse(422, errorBody('FLOW_ROUTE_CYCLE', 'cycle')) : undefined);
    const onDone = vi.fn();
    wrap(<FlowRouteDialog unitOptions={UNITS} timezone={TZ} onDone={onDone} />);
    fillRoute();
    const alert = await screen.findByTestId('save-failure-alert');
    expect(screen.getByTestId('flow-route-form').firstElementChild).toBe(alert);
    expect(alert.querySelector('[data-testid="refusal"][data-code="FLOW_ROUTE_CYCLE"]')).toBeTruthy();
    expect((screen.getByLabelText(FROM) as HTMLSelectElement).value).toBe('u1');
    expect(onDone).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });

  const fillLevel = () => {
    fireEvent.change(bufferSelect(), { target: { value: 'u1|u2' } });
    fireEvent.change(screen.getByLabelText('Read at date'), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByLabelText('Read at time'), { target: { value: '06:00' } });
    fireEvent.change(screen.getByLabelText('Buffer level'), { target: { value: '60' } });
    fireEvent.blur(screen.getByLabelText('Buffer level'));
    fireEvent.click(screen.getByRole('button', { name: 'Record level' }));
  };
  const BUFFERS = [{ value: 'u1|u2', label: 'Reactor → Extruder', uom: 't' }];

  it('a recorded level ends in a toast and the dialog closes', async () => {
    reply = (call) => (call.method === 'POST' ? jsonResponse(201, LEVEL) : undefined);
    const onClose = vi.fn();
    wrap(<BufferLevelDialog bufferOptions={BUFFERS} timezone={TZ} onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Record buffer level' })).toBeTruthy();
    fillLevel();
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ title: 'Buffer level recorded' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('save-failure-alert')).toBeNull();
  });

  it('X23 follow-up: Enter in a time already taken submits the dialog; Enter in one still to be read is held back', async () => {
    let posts = 0;
    reply = (call) => (call.method === 'POST' ? (posts += 1, jsonResponse(201, LEVEL)) : undefined);
    const onClose = vi.fn();
    wrap(<BufferLevelDialog bufferOptions={BUFFERS} timezone={TZ} onClose={onClose} />);
    fireEvent.change(bufferSelect(), { target: { value: 'u1|u2' } });
    fireEvent.change(screen.getByLabelText('Buffer level'), { target: { value: '60' } });
    fireEvent.blur(screen.getByLabelText('Buffer level'));
    fireEvent.change(screen.getByLabelText('Read at date'), { target: { value: '2026-10-01' } });
    const time = screen.getByLabelText('Read at time');
    fireEvent.change(time, { target: { value: '6:0' } });
    time.focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByText('Enter the time as HH:MM (24-hour).')).toBeInTheDocument();
    expect(posts).toBe(0);
    fireEvent.change(time, { target: { value: '06:00' } });
    // a taken time lets Enter through; the browser's implicit submission then presses the form's default button, the
    // footer's "Record level" (form-associated through `form=`, owner 14 Dec 2026), which user-event cannot see outside the form
    expect(fireEvent.keyDown(time, { key: 'Enter' })).toBe(true);
    expect(screen.getByRole('button', { name: 'Record level' })).toHaveAttribute('form', 'buffer-level-form');
    fireEvent.submit(screen.getByTestId('buffer-level-form'));
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ title: 'Buffer level recorded' }));
    expect(posts).toBe(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('a refused level is the red alert at the top, the input kept', async () => {
    reply = (call) => (call.method === 'POST' ? jsonResponse(403, errorBody('FORBIDDEN_ROLE', 'role')) : undefined);
    const onClose = vi.fn();
    wrap(<BufferLevelDialog bufferOptions={BUFFERS} timezone={TZ} onClose={onClose} />);
    fillLevel();
    const alert = await screen.findByTestId('save-failure-alert');
    expect(screen.getByTestId('buffer-level-form').firstElementChild).toBe(alert);
    expect((bufferSelect() as HTMLSelectElement).value).toBe('u1|u2');
    expect(onClose).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });

  it('Buffer levels: the table first, "Record level" in the card head opens the dialog', async () => {
    reply = (call) => (call.method === 'GET' ? jsonResponse(200, { items: [LEVEL], nextCursor: null }) : undefined);
    const refs = { timezone: TZ, unitName: (id: string) => (id === 'u1' ? 'Reactor' : 'Extruder') } as unknown as Parameters<typeof BufferLevelsSection>[0]['refs'];
    wrap(<BufferLevelsSection refs={refs} bufferOptions={BUFFERS} canWrite />);
    expect(await screen.findByRole('table', { name: 'Buffer levels' })).toBeTruthy();
    expect(screen.queryByTestId('buffer-level-form')).toBeNull();
    fireEvent.click(screen.getByTestId('buffer-level-new'));
    expect(await screen.findByTestId('buffer-level-form')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByTestId('buffer-level-form')).toBeNull());
  });

  it('Buffer levels: without an approved buffer route the action says why it is disabled; readers get no action', async () => {
    reply = () => jsonResponse(200, { items: [], nextCursor: null });
    const refs = { timezone: TZ, unitName: () => '' } as unknown as Parameters<typeof BufferLevelsSection>[0]['refs'];
    const { unmount } = wrap(<BufferLevelsSection refs={refs} bufferOptions={[]} canWrite />);
    expect(screen.getByRole('button', { name: 'Record level' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByTestId('disabled-reason').textContent).toBe('Approve a route with a buffer first.');
    unmount();
    wrap(<BufferLevelsSection refs={refs} bufferOptions={BUFFERS} canWrite={false} />);
    expect(screen.queryByRole('button', { name: 'Record level' })).toBeNull();
  });

  // page 48 ruling 21, owner 14 Dec 2026: the dialog on DialogShell; the draft rule is the head's subtitle
  it('Add route dialog: no toggletip, the draft rule under the title, focus in "From unit", 40 px, Cancel then primary, Esc closes', async () => {
    const onDone = vi.fn();
    wrap(<FlowRouteDialog unitOptions={UNITS} timezone={TZ} onDone={onDone} />);
    const dialog = screen.getByRole('dialog', { name: 'Add route' });
    expect(within(dialog).queryByRole('button', { name: 'About Add route' })).toBeNull();
    expect(within(dialog).getByText('A draft until a manager approver other than you approves it')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(FROM)));
    expect(screen.getByTestId('flow-route-form')).not.toHaveClass('[&_input]:h-9');
    expect(within(dialog).getAllByRole('button').filter((b) => /^(Cancel|Add draft route)$/.test(b.textContent ?? '')).map((b) => b.textContent)).toEqual(['Cancel', 'Add draft route']);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  // page 48 ruling 22: the ⓘ sentence lives in the Buffer levels card help
  it('Record buffer level dialog: no toggletip, the small DialogShell (480 px), focus in "Buffer", Esc closes', async () => {
    const onClose = vi.fn();
    wrap(<BufferLevelDialog bufferOptions={BUFFERS} timezone={TZ} onClose={onClose} />);
    const dialog = screen.getByRole('dialog', { name: 'Record buffer level' });
    expect(dialog).toHaveClass('max-w-[480px]');
    expect(within(dialog).queryByText(/within 24 h/)).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'About Record buffer level' })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(bufferSelect()));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Buffer levels: a report-look card without a help (the 24 h rule is in the Routes help), read time without the zone', async () => {
    reply = (call) => (call.method === 'GET' ? jsonResponse(200, { items: [LEVEL], nextCursor: null }) : undefined);
    const refs = { timezone: TZ, unitName: (id: string) => (id === 'u1' ? 'Reactor' : 'Extruder') } as unknown as Parameters<typeof BufferLevelsSection>[0]['refs'];
    wrap(<BufferLevelsSection refs={refs} bufferOptions={BUFFERS} canWrite />);
    const table = await screen.findByRole('table', { name: 'Buffer levels' });
    expect(screen.getByTestId('buffer-levels-card')).toHaveClass('rounded-xl', 'border', 'bg-card', 'p-4');
    expect(screen.queryByText(/replaces the configured usable inventory/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'About this card: Buffer levels' })).toBeNull();
    await waitFor(() => expect(within(table).getByText(/06:00/)).toBeTruthy());
    expect(table.textContent).not.toMatch(/Asia\/Tehran|\+03:30/);
  });

  it('Plant flow page: no header description; Routes card with its one help, own empty message and Add route (small) in its head', async () => {
    wrap(<PlantFlowPage />);
    expect(await screen.findByText('Without routes no stop propagates between units: each unit counts its own losses only.')).toBeTruthy();
    expect(screen.queryByText(/a stop upstream uses the buffer's cover/)).toBeNull();
    const routes = screen.getByTestId('flow-routes-card');
    expect(within(routes).getByRole('button', { name: 'About this card: Routes' })).toBeTruthy();
    expect(within(screen.getByRole('banner')).queryByTestId('flow-route-new')).toBeNull();
    expect(within(routes).getByTestId('flow-route-new')).not.toHaveClass('h-9');
  });

  // page 48 Ask 48.2: a draft is decided on its approval page; approved routes keep Retire here
  it('Routes: a draft reads "Review and decide", an approved route opens its 420 px Retire confirmation; "From …" without a zone', async () => {
    reply = (call) => (call.method === 'GET' && call.url.pathname === '/api/v2/flow-routes' ? jsonResponse(200, { items: [ROUTE, APPROVED], nextCursor: null }) : undefined);
    wrap(<PlantFlowPage />);
    await screen.findAllByTestId('flow-route-row');
    const draft = document.getElementById('flow-route-fr1') as HTMLElement;
    expect(draft.textContent).not.toMatch(/Asia\/Tehran|\+03:30|open-ended/);
    expect(within(draft).getByText(/^From /)).toBeTruthy();
    expect(within(draft).getByTestId('review-and-decide')).toBeTruthy();
    expect(within(draft).queryByTestId('approve-version')).toBeNull();
    const row = document.getElementById('flow-route-fr2') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Retire…' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Retire this flow route?' });
    expect(dialog).toHaveClass('max-w-[480px]');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  // page 48 T3: titled parts, 40 px, required marks, "Adding…" while it runs
  it('Add route: parts Route · Buffer between them · Validity; 40 px controls; the required marks; "Adding…" while it runs', async () => {
    reply = (call) => (call.method === 'POST' ? (new Promise<Response>(() => undefined) as unknown as Response) : undefined);
    wrap(<FlowRouteDialog unitOptions={UNITS} timezone={TZ} onDone={vi.fn()} />);
    const form = screen.getByTestId('flow-route-form');
    const legends = Array.from(form.querySelectorAll('fieldset > legend')).map((legend) => legend.textContent ?? '');
    expect(legends.filter((text) => ['Route', 'Buffer between them', 'Validity'].includes(text))).toEqual(['Route', 'Buffer between them', 'Validity']);
    for (const select of within(form).getAllByRole('combobox')) expect(select).toHaveClass('h-8');
    for (const input of within(form).getAllByRole('textbox')) expect(input.className.split(' ')).not.toContain('h-9');
    for (const label of [FROM, TO]) expect(screen.getByLabelText(label)).toHaveAttribute('aria-required', 'true');
    expect(within(screen.getByTestId('field-routeEffectiveFrom')).getByText('*')).toBeTruthy();
    fillRoute();
    expect(await screen.findByRole('button', { name: 'Adding…' })).toBeDisabled();
  });

  it('Record buffer level: the chosen buffer fills its inventory unit; a typed unit is what is sent', async () => {
    const calls = stubV2Fetch((call) => (call.method === 'POST' ? jsonResponse(201, LEVEL) : undefined));
    const options = [...BUFFERS, { value: 'u2|u1', label: 'Extruder → Reactor', uom: 'm3' }];
    wrap(<BufferLevelDialog bufferOptions={options} timezone={TZ} onClose={vi.fn()} />);
    fireEvent.change(bufferSelect(), { target: { value: 'u2|u1' } });
    expect((screen.getByLabelText(/^Unit/) as HTMLInputElement).value).toBe('m3');
    fireEvent.change(screen.getByLabelText(/^Unit/), { target: { value: 'kg' } });
    fireEvent.change(screen.getByLabelText('Read at date'), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByLabelText('Read at time'), { target: { value: '06:00' } });
    fireEvent.change(screen.getByLabelText('Buffer level'), { target: { value: '60' } });
    fireEvent.blur(screen.getByLabelText('Buffer level'));
    fireEvent.click(screen.getByRole('button', { name: 'Record level' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ fromUnitId: 'u2', toUnitId: 'u1', uom: 'kg' });
  });
});
