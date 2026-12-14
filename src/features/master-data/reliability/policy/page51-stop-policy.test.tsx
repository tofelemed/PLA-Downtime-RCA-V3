import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { MicroStopPolicyView, TransitionAllowanceView } from '@/api/v2/types/reliability';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { policySaveResult } from './policy-save-result';
import { allowanceHelp, microStopHelp, stopEngineHelp, versionHelp } from './stop-policy-help';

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

/** "engine" as a word ("engineer" is fine): the banned word of the base brief (UI review 51.2) */
const ENGINE = /\bengine\b/i;
const labelsOf = (root: ParentNode) => Array.from(root.querySelectorAll('[aria-label],[title]')).map((el) => `${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('title') ?? ''}`);

// Page 51 (owner D24) on the CPA standard (owner 14 Dec 2026): Production rules › Stop and plan policy — header, scope, the
// version card, cards and helps, preview, step dialogs, roles
describe('page 51 · Stop and plan policy', () => {
  beforeEach(() => {
    actAs('manager_approver');
    micro = MICRO;
    calls = stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: "Configuration" above "Production rules", the tabs and the scope "Applies to" ("Whole plant") top right; no band', async () => {
    renderPage();
    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('Configuration')).toBeInTheDocument();
    expect(within(banner).getByRole('heading', { level: 1, name: 'Production rules' })).toBeInTheDocument();
    expect(within(banner).getByRole('link', { name: 'Stop and plan policy' })).toBeInTheDocument();
    expect(within(banner).getByRole('combobox', { name: 'Applies to' })).toHaveAttribute('placeholder', 'Whole plant');
    expect(screen.queryByRole('group', { name: 'Policy scope' })).toBeNull();
    expect(screen.queryByText('Applies to', { selector: 'label' })).toBeNull();
  });

  it('version once: its card names version, scope and start; the setting cards have no "In force" or "Notes" row; the seed note is gone', async () => {
    renderPage();
    const facts = await screen.findByTestId('policy-version-facts');
    expect(facts).toHaveTextContent('Version1');
    expect(facts).toHaveTextContent('Appliesplant-wide');
    expect(facts).toHaveTextContent('In forceFrom the start');
    const micro = await screen.findByTestId('micro-stop-current');
    expect(within(micro).queryByText('In force', { selector: 'dt' })).toBeNull();
    expect(within(micro).queryByText('Notes', { selector: 'dt' })).toBeNull();
    expect(screen.queryByTestId('policy-note')).toBeNull();
    expect(document.body).not.toHaveTextContent('Built-in default; change it by recording a new version.');
  });

  it('a unit without its own version reads "plant-wide (this unit has no version of its own)"', async () => {
    renderPage('/master-data/stop-policy?unitId=u1');
    expect(await screen.findByTestId('policy-version-facts')).toHaveTextContent('plant-wide (this unit has no version of its own)');
  });

  // UI review 51.5: the note truncates on one line with its full text on hover and focus
  it('a person\'s note is one row, truncated, its full text on hover', async () => {
    micro = { ...MICRO, notes: 'Demo: the showcase plans do not deduct scheduled maintenance' };
    renderPage();
    const note = await screen.findByTestId('policy-note');
    expect(note.textContent).toBe('Demo: the showcase plans do not deduct scheduled maintenance');
    expect(note).toHaveClass('truncate');
    expect(note).toHaveAttribute('title', 'Demo: the showcase plans do not deduct scheduled maintenance');
  });

  // UI review 51.2: "engine" is a banned word: no visible text, help, accessible name, dialog or result holds it
  it('words: no "engine" on the page, in its helps, its dialog or its result', async () => {
    renderPage('/master-data/stop-policy?unitId=u1');
    await screen.findByTestId('stop-engine-current');
    expect(screen.getByRole('heading', { level: 2, name: 'Stop detection' })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(ENGINE);
    expect(labelsOf(document.body).filter((label) => ENGINE.test(label))).toEqual([]);
    for (const help of [versionHelp(), stopEngineHelp(), microStopHelp(), allowanceHelp()]) expect(textOf(help)).not.toMatch(ENGINE);
    expect(stopEngineHelp().title).toBe('Stop detection');
    fireEvent.click(screen.getByRole('button', { name: 'Propose new version of Stop detection' }));
    const panel = await screen.findByRole('dialog', { name: 'Stop detection: new version' });
    expect(panel.textContent).not.toMatch(ENGINE);
    for (let step = 0; step < 3; step += 1) fireEvent.click(within(panel).getByRole('button', { name: 'Next' }));
    expect(within(panel).getByRole('button', { name: 'Send stop detection settings for approval' })).toBeInTheDocument();
    expect(panel.textContent).not.toMatch(ENGINE);
    expect(labelsOf(panel).filter((label) => ENGINE.test(label))).toEqual([]);
    const result = policySaveResult({ what: 'Stop detection', saved: { version: 2, effectiveFrom: EPOCH }, unitId: '', dateTime: () => 'now' });
    expect(result.title).toBe('Sent for approval — a second person approves it before it applies');
    expect(`${result.title} ${result.message}`).not.toMatch(ENGINE);
  });

  it('backdate (Ask 51.5): a backdated version shows the date and its reason as rows of the version card', async () => {
    micro = { ...MICRO, version: 2, effectiveFrom: '2026-11-01T02:30:00Z', requestedEffectiveFrom: '2026-11-01T02:30:00Z', backdateReason: 'Commissioning of the new extruder line', notes: null };
    renderPage();
    const facts = await screen.findByTestId('policy-version-facts');
    expect(facts).toHaveTextContent('Backdated to');
    expect(facts).toHaveTextContent('Reason for backdatingCommissioning of the new extruder line');
  });

  it('cards and helps: four cards, "?" at the end of each head, no "State engine preview" card; the rules in the helps', async () => {
    renderPage();
    await screen.findByTestId('micro-stop-current');
    const helps = screen.getAllByRole('button', { name: /^About this card: / }).map((b) => b.getAttribute('aria-label'));
    expect(helps).toEqual(['About this card: Policy version', 'About this card: Grade-change allowance', 'About this card: Stop detection', 'About this card: Micro-stops and trips']);
    expect(screen.queryByRole('heading', { name: 'State engine preview' })).toBeNull();
    expect(textOf(versionHelp())).toContain('a SuperAdmin may approve its own');
    expect(textOf(microStopHelp())).toContain('Total downtime includes them');
    expect(textOf(stopEngineHelp())).toContain('counted once in MTBF');
    expect(textOf(microStopHelp())).toContain('not an MTBF failure');
    expect(textOf(allowanceHelp())).toContain('applies to computed periods only');
    for (const help of [versionHelp(), stopEngineHelp(), microStopHelp(), allowanceHelp()]) expect(textOf(help)).not.toMatch(/server|oee_policy|D04|pilot/i);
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

  it('trip reasons (Ask 51.7): "Name · CODE" and "CODE · Not in the code library"; one picker per reason; the body keeps codes', async () => {
    renderPage();
    const card = await screen.findByTestId('micro-stop-current');
    await waitFor(() => expect(card).toHaveTextContent('Extruder trip · TRIP-01'));
    expect(card).toHaveTextContent('XTRP · Not in the code library');
    fireEvent.click(screen.getByRole('button', { name: 'Propose new version of Micro-stops and trips' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    const editor = await screen.findByTestId('trip-reasons-editor');
    expect(within(editor).getAllByTestId('trip-reason-row')).toHaveLength(2);
    expect(within(editor).getByRole('button', { name: 'Add a trip reason' })).toBeInTheDocument();
    expect(within(editor).queryByText(/A process trip is always/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send new version for approval' }));
    await waitFor(() => expect(calls.find((call) => call.method === 'POST' && call.url.pathname.endsWith('/micro-stop-policies'))?.body).toMatchObject({ tripReasonCodes: ['TRIP-01', 'XTRP'] }));
  });

  it('stop detection checks: a wrong field is marked with its own message; Next says why it is disabled', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Propose new version of Stop detection' }));
    const restart = await screen.findByLabelText('Restart confirmation (seconds)');
    fireEvent.change(restart, { target: { value: '-10' } });
    expect(restart).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Stop debounce (seconds)')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByText('Whole seconds from 0 to 86400')).toBeInTheDocument();
    const next = screen.getByRole('button', { name: 'Next' });
    expect(next).toBeDisabled();
    expect(document.getElementById(next.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Correct the marked fields first.');
  });

  it('grade change (5.1): a stored planned version reads as the old setting; the form offers only the loss choice and can send it', async () => {
    renderPage();
    const value = await screen.findByTestId('transition-allowance');
    expect(value).toHaveTextContent('Deducted in the plan (old setting)');
    expect(within(value).queryByRole('button')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Propose new version of Grade-change allowance' }));
    expect(await screen.findByLabelText(/Count the allowance against the plan/)).toBeChecked();
    expect(screen.queryByLabelText(/Plans already allow/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByTestId('allowance-review')).toHaveTextContent('Grade changesCount the allowance against the plan');
    expect(screen.getByRole('button', { name: 'Send for approval' })).toBeEnabled();
  });

  it('card heads: "Propose" is small and grey; the preview before it', async () => {
    renderPage();
    const propose = await screen.findByRole('button', { name: 'Propose new version of Stop detection' });
    expect(propose).toHaveTextContent('Propose');
    const preview = screen.getByTestId('preview-derived-stops');
    expect(preview.compareDocumentPosition(propose) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each(['production_accountant', 'production_engineer', 'reliability_engineer', 'quality_approver'])('roles (Ask 51.2): %s reads the page; "Propose" closed with the reason on hover', async (role) => {
    actAs(role);
    renderPage();
    await screen.findByTestId('micro-stop-current');
    await waitFor(() => expect(screen.getAllByRole('button', { name: /^Propose new version of/ })).toHaveLength(3));
    for (const button of screen.getAllByRole('button', { name: /^Propose new version of/ })) expect(button).toBeDisabled();
    expect(screen.getAllByText('Manager approvers record new versions.')).toHaveLength(3);
  });

  it('roles (Ask 51.1): an operator gets the refusal under "Configuration" with the tab row of the pages it may open', () => {
    actAs('operator');
    renderPage();
    expect(screen.getByText('Your roles in this plant do not include Stop and plan policy.')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Configuration')).toBeInTheDocument();
    const row = screen.getByRole('navigation', { name: 'Pages of this setup area' });
    expect(within(row).getAllByRole('link').map((link) => link.textContent)).toEqual(['Standby equipment']);
  });

  it('dates: the version card reads the short plant form', async () => {
    micro = { ...MICRO, version: 3, effectiveFrom: '2026-11-12T04:24:00Z', notes: null };
    renderPage();
    expect(await screen.findByTestId('policy-version-facts')).toHaveTextContent(/In forceSince 12 Nov \d\d:\d\d$/);
  });
});
