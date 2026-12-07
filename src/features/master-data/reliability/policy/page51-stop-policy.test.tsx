import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { MicroStopPolicyView, TransitionAllowanceView } from '@/api/v2/types/reliability';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { policySaveResult } from './policy-save-result';
import { allowanceHelp, microStopHelp, stopEngineHelp, MICRO_STOP_INFO, STOP_ENGINE_INFO } from './stop-policy-help';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { StopPolicyPage } = await import('./stop-policy-page');

const EPOCH = '1970-01-01T00:00:00.000Z';
const MICRO: MicroStopPolicyView = {
  id: 'p1', unitId: null, version: 1, microStopSeconds: 60, microStopSecondsByAssetClass: {}, tripReasonCodes: ['TRIP-01', 'XTRP'],
  effectiveFrom: EPOCH, notes: 'Seeded on first use from the D04 default', requestedEffectiveFrom: null, backdateReason: null,
};
const ALLOWANCE: TransitionAllowanceView = { id: 'p1', unitId: null, version: 1, transitionAllowanceInPlan: 'planned', effectiveFrom: EPOCH, notes: null };
const STOP = { id: 'p1', unitId: null, version: 1, effectiveFrom: EPOCH, notes: null, requestedEffectiveFrom: null, backdateReason: null, deriveFromState: true, debounceSeconds: 5, restartConfirmSeconds: 10, duplicateToleranceSeconds: 120, autoMergeDuplicates: true, incidentWindowSeconds: 120 };
const TRIP = { id: 'c1', library: 'reason', code: 'TRIP-01', name: 'Extruder trip', description: null, parentId: null, path: 'c1', level: 0, version: 1, rowVersion: 1, effectiveFrom: null, effectiveTo: null, active: true };
const PREVIEW = {
  mapped: true, unitId: 'u1', from: '2026-11-13T00:00:00Z', to: '2026-11-14T00:00:00Z', settings: STOP,
  stops: [{ key: 's1', state: 'stopped', scheduleClass: 'unplanned', startTime: '2026-11-13T02:00:00Z', endTime: null, description: 'Stopped' }],
  slowdowns: [{ key: 'w1', startTime: '2026-11-13T04:00:00Z', endTime: '2026-11-13T05:00:00Z', fraction: '0.35', meanValue: 39, description: 'Reduced' }],
};

let micro: MicroStopPolicyView = MICRO;
let calls: V2Call[] = [];

function reply(call: V2Call): Response | undefined {
  const path = call.url.pathname;
  if (path.endsWith('/stop-event-policies/current')) return jsonResponse(200, STOP);
  if (path.endsWith('/micro-stop-policies/current')) return jsonResponse(200, micro);
  if (path.endsWith('/transition-allowance-policies/current')) return jsonResponse(200, ALLOWANCE);
  if (path.endsWith('/reason-codes')) return jsonResponse(200, listPage([TRIP]));
  if (path.includes('preview')) return jsonResponse(200, PREVIEW);
  if (path.includes('units')) return jsonResponse(200, listPage([{ id: 'u1', code: 'EXT1', name: 'Extruder 1', status: 'active' }]));
  if (call.method === 'POST') return jsonResponse(201, { ...MICRO, version: 2 });
  return undefined;
}

const renderPage = (path = '/master-data/stop-policy') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <StopPolicyPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const textOf = (help: ReturnType<typeof stopEngineHelp>) => JSON.stringify(help);

const setWidth = (wide: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('min-width: 640px') ? wide : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, onchange: null, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false }));

/** "engine" as a word ("engineer" is fine): the banned word of the base brief (UI review 51.2) */
const ENGINE = /\bengine\b/i;
const labelsOf = (root: ParentNode) => Array.from(root.querySelectorAll('[aria-label],[title]')).map((el) => `${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('title') ?? ''}`);

// Page 51 (owner D24): Stop and plan policy — header, band, the version strip, cards and helps, preview, forms, roles
describe('page 51 · Stop and plan policy', () => {
  beforeEach(() => {
    actAs('manager_approver');
    micro = MICRO;
    calls = stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header and band: "Configuration" above the title; the scope "Applies to" reads "Whole plant", unlabelled', async () => {
    renderPage();
    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('Configuration')).toBeInTheDocument();
    expect(within(banner).getByRole('heading', { level: 1, name: 'Stop and plan policy' })).toBeInTheDocument();
    const band = screen.getByRole('group', { name: 'Policy scope' });
    expect(within(band).getByRole('combobox', { name: 'Applies to' })).toHaveAttribute('placeholder', 'Whole plant');
    expect(screen.queryByText('Applies to', { selector: 'label' })).toBeNull();
  });

  it('version once: the strip names version, scope and start; no "In force" or "Notes" row; the seed note is gone', async () => {
    renderPage();
    const strip = await screen.findByTestId('policy-version-line');
    expect(strip).toHaveTextContent('Version 1 · plant-wide · Built-in default (from the start)');
    expect(screen.getAllByText(/Version 1 · plant-wide/)).toHaveLength(1);
    await screen.findByTestId('micro-stop-current');
    expect(screen.queryByText('In force', { selector: 'dt' })).toBeNull();
    expect(screen.queryByText('Notes', { selector: 'dt' })).toBeNull();
    expect(document.body).not.toHaveTextContent('Built-in default; change it by recording a new version.');
  });

  it('a unit without its own version reads "plant-wide (this unit has no version of its own)"', async () => {
    renderPage('/master-data/stop-policy?unitId=u1');
    expect(await screen.findByTestId('policy-version-line')).toHaveTextContent('plant-wide (this unit has no version of its own)');
  });

  // UI review 51.5: one separator rule; the note wraps below 640 px and truncates from 640 px with its full text
  it('version once: every part after the first starts with "·"; the note wraps on a phone', async () => {
    micro = { ...MICRO, notes: 'Demo: the showcase plans do not deduct scheduled maintenance' };
    renderPage();
    const note = await screen.findByTestId('policy-note');
    expect(note.textContent).toBe('· Demo: the showcase plans do not deduct scheduled maintenance');
    expect(note.className.split(' ')).not.toContain('truncate');
    expect(note).toHaveClass('sm:truncate', 'sm:max-w-md');
    expect(note).toHaveAttribute('title', 'Demo: the showcase plans do not deduct scheduled maintenance');
    expect(note.parentElement).toHaveClass('gap-x-1');
  });

  it('backdate: the backdated part starts with "·" like the others', async () => {
    micro = { ...MICRO, version: 2, effectiveFrom: '2026-11-01T02:30:00Z', requestedEffectiveFrom: '2026-11-01T02:30:00Z', backdateReason: 'Commissioning', notes: null };
    renderPage();
    expect((await screen.findByTestId('policy-backdate')).textContent?.startsWith('·')).toBe(true);
  });

  // UI review 51.3: a band with one control does not fold
  it('band below 640 px: the unit field shows at full width, with no summary button', () => {
    setWidth(false);
    renderPage();
    const band = screen.getByRole('group', { name: 'Policy scope' });
    expect(within(band).getByRole('combobox', { name: 'Applies to' })).toBeInTheDocument();
    expect(screen.queryByTestId('band-summary')).toBeNull();
  });

  // UI review 51.2: "engine" is a banned word: no visible text, help, accessible name, panel or dialog title holds it
  it('words: no "engine" on the page, in its helps, its side panel or its result dialog', async () => {
    renderPage('/master-data/stop-policy?unitId=u1');
    await screen.findByTestId('stop-engine-current');
    expect(screen.getByRole('heading', { level: 2, name: 'Stop detection' })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(ENGINE);
    expect(labelsOf(document.body).filter((label) => ENGINE.test(label))).toEqual([]);
    for (const help of [stopEngineHelp(), microStopHelp(), allowanceHelp()]) expect(textOf(help)).not.toMatch(ENGINE);
    expect(stopEngineHelp().title).toBe('About stop detection');
    fireEvent.click(screen.getByRole('button', { name: 'Propose new version of Stop detection' }));
    const panel = await screen.findByRole('dialog', { name: 'Stop detection: new version' });
    expect(panel.textContent).not.toMatch(ENGINE);
    expect(within(panel).getByRole('button', { name: 'Send stop detection settings for approval' })).toBeInTheDocument();
    expect(labelsOf(panel).filter((label) => ENGINE.test(label))).toEqual([]);
    const result = policySaveResult({ what: 'Stop detection', saved: { version: 2, effectiveFrom: EPOCH }, unitId: '', dateTime: () => 'now' });
    expect(result.title).toBe('Sent for approval — a second person approves it before it applies');
    expect(`${result.title} ${result.message}`).not.toMatch(ENGINE);
  });

  it('backdate (Ask 51.5): a backdated version shows "Backdated" and its reason in the strip', async () => {
    micro = { ...MICRO, version: 2, effectiveFrom: '2026-11-01T02:30:00Z', requestedEffectiveFrom: '2026-11-01T02:30:00Z', backdateReason: 'Commissioning of the new extruder line', notes: null };
    renderPage();
    const backdate = await screen.findByTestId('policy-backdate');
    expect(backdate).toHaveTextContent('Backdated');
    expect(backdate).toHaveTextContent('Commissioning of the new extruder line');
  });

  it('cards and helps: three cards with one help each, no ⓘ, no "State engine preview" card; today\'s sentences in the helps', async () => {
    renderPage();
    await screen.findByTestId('micro-stop-current');
    const helps = screen.getAllByRole('button', { name: /^About this card: / }).map((b) => b.getAttribute('aria-label'));
    expect(helps).toEqual(['About this card: Stop detection', 'About this card: Micro-stops and trips', 'About this card: Grade-change allowance']);
    expect(screen.queryByRole('heading', { name: 'State engine preview' })).toBeNull();
    expect(textOf(stopEngineHelp())).toContain(STOP_ENGINE_INFO);
    expect(textOf(microStopHelp())).toContain(MICRO_STOP_INFO);
    expect(textOf(stopEngineHelp())).toContain('counted once in MTBF');
    expect(textOf(microStopHelp())).toContain('not an MTBF failure');
    expect(textOf(allowanceHelp())).toContain('applies to computed periods only');
    for (const help of [stopEngineHelp(), microStopHelp(), allowanceHelp()]) expect(textOf(help)).not.toMatch(/server|oee_policy|D04|pilot/i);
  });

  it('preview: disabled on the whole plant with "Choose a unit first."; with a unit a table of derived stops and slowdowns', async () => {
    const first = renderPage();
    const preview = await screen.findByTestId('preview-derived-stops');
    expect(preview).toBeDisabled();
    expect(document.getElementById(preview.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Choose a unit first.');
    first.unmount();
    renderPage('/master-data/stop-policy?unitId=u1');
    fireEvent.click(await screen.findByTestId('preview-derived-stops'));
    fireEvent.click(await screen.findByRole('button', { name: 'Preview derived stops and slowdowns' }));
    const table = await screen.findByRole('table', { name: 'Derived stops and slowdowns' });
    expect(within(table).getByText('Stop · Unplanned')).toBeInTheDocument();
    expect(within(table).getByText('Slowdown · 35 % of the rate lost')).toBeInTheDocument();
    expect(within(table).getByText('Open at window end')).toBeInTheDocument();
  });

  it('trip reasons (Ask 51.7): "CODE · Name" and "CODE · Not in the code library"; one picker per reason; the body keeps codes', async () => {
    renderPage();
    const card = await screen.findByTestId('micro-stop-current');
    await waitFor(() => expect(card).toHaveTextContent('TRIP-01 · Extruder trip'));
    expect(card).toHaveTextContent('XTRP · Not in the code library');
    fireEvent.click(screen.getByRole('button', { name: 'Propose new version of Micro-stops and trips' }));
    const editor = await screen.findByTestId('trip-reasons-editor');
    expect(within(editor).getAllByTestId('trip-reason-row')).toHaveLength(2);
    expect(within(editor).getByRole('button', { name: 'Add a trip reason' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send new version for approval' }));
    await waitFor(() => expect(calls.find((call) => call.method === 'POST' && call.url.pathname.endsWith('/micro-stop-policies'))?.body).toMatchObject({ tripReasonCodes: ['TRIP-01', 'XTRP'] }));
  });

  it('stop detection checks: a wrong field is marked with its own message; Send says why it is disabled', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Propose new version of Stop detection' }));
    const restart = await screen.findByLabelText('Restart confirmation (seconds)');
    fireEvent.change(restart, { target: { value: '-10' } });
    expect(restart).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Stop debounce (seconds)')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByText('Whole seconds from 0 to 86400')).toBeInTheDocument();
    const record = screen.getByRole('button', { name: 'Send stop detection settings for approval' });
    expect(record).toBeDisabled();
    expect(document.getElementById(record.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Correct the marked fields first.');
    expect(screen.getByLabelText('Notes')).toBeInTheDocument();
  });

  it('grade change: the chosen title alone; Send says "Choose the other option first." until the other is chosen', async () => {
    renderPage();
    const value = await screen.findByTestId('transition-allowance');
    expect(value).toHaveTextContent('Plans already allow for standard grade changes');
    expect(within(value).queryByRole('button')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Propose new version of Grade-change allowance' }));
    const record = await screen.findByRole('button', { name: 'Send for approval' });
    expect(record).toBeDisabled();
    expect(screen.getByText('Choose the other option first.')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/Count the allowance against the plan/));
    expect(record).toBeEnabled();
  });

  it('40 px: the Record buttons are the default size', async () => {
    renderPage();
    expect(await screen.findByRole('button', { name: 'Propose new version of Stop detection' })).not.toHaveClass('h-9');
  });

  it.each(['production_accountant', 'production_engineer', 'reliability_engineer', 'quality_approver'])('roles (Ask 51.2): %s reads the page, no Record, the readers\' line once', async (role) => {
    actAs(role);
    renderPage();
    await screen.findByTestId('micro-stop-current');
    expect(screen.queryByRole('button', { name: /^Propose new version of/ })).toBeNull();
    expect(screen.getAllByText('· Manager approvers record new versions.')).toHaveLength(1);
  });

  it('roles (Ask 51.1): an operator gets the refusal under "Configuration" with the tab row of the pages it may open', () => {
    actAs('operator');
    renderPage();
    expect(screen.getByText('Your roles in this plant do not include Stop and plan policy.')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Configuration')).toBeInTheDocument();
    const row = screen.getByRole('navigation', { name: 'Pages of this setup area' });
    expect(within(row).getAllByRole('link').map((link) => link.textContent)).toEqual(['Standby equipment']);
  });

  it('dates: the strip reads the short plant form', async () => {
    micro = { ...MICRO, version: 3, effectiveFrom: '2026-11-12T04:24:00Z', notes: null };
    renderPage();
    expect(await screen.findByTestId('policy-version-line')).toHaveTextContent(/in force since 12 Nov \d\d:\d\d$/);
  });
});
