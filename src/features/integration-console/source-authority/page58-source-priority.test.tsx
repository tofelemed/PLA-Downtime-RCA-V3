import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { SourceAuthorityInForceView, SourceAuthorityVersionView } from '@/api/v2/types/source-authority';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
let declared = false;
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: declared, isDay: false, targetSource: 'plan' }) }));

const { SourceAuthorityPage } = await import('./source-authority-page');

const MQTT_POLICY = {
  measurement: 'output',
  primarySource: 'mqtt',
  fallback: null,
  measurementHierarchy: { boundary: 'extruder_outlet', conditions: ['primary_missing'], entries: [{ rank: 1, sourceClass: 'calibrated_primary', source: 'mqtt', signalSourceKey: 'EXT1-Throughput', boundary: 'extruder_outlet' }] },
};
const TWO_RANKS = {
  measurement: 'output',
  primarySource: 'pi_counter',
  fallback: null,
  measurementHierarchy: {
    boundary: 'reactor_outlet',
    conditions: ['primary_missing', 'primary_stale'],
    entries: [
      { rank: 2, sourceClass: 'redundant_measurement', source: 'pi_counter', signalSourceKey: 'FT-102.TOT', boundary: 'reactor_outlet' },
      { rank: 1, sourceClass: 'calibrated_primary', source: 'pi_counter', signalSourceKey: 'FT-101.TOT', boundary: 'reactor_outlet' },
    ],
  },
};

const base: SourceAuthorityVersionView = {
  id: 'v1', version: 1, unitId: 'u1', state: 'approved', inForce: true, effectiveFrom: '2026-10-17T02:00:00.000Z', effectiveTo: null, basedOnId: null,
  createdBy: 'mina', createdAt: '2026-10-18T12:29:00.000Z', approvedBy: 'sara', approvedAt: '2026-10-18T12:50:00.000Z', rejectedBy: null, rejectedAt: null, rejectionReason: null,
  notes: 'Commissioned with the line', requestedEffectiveFrom: '2026-10-17T02:00:00.000Z', backdateReason: 'meter in service since start-up', policy: MQTT_POLICY,
};
const DRAFT: SourceAuthorityVersionView = { ...base, id: 'v2', version: 2, state: 'proposed', inForce: false, basedOnId: 'v1', createdBy: 'neda', createdAt: '2026-11-01T06:00:00.000Z', approvedBy: null, approvedAt: null, notes: null, requestedEffectiveFrom: null, backdateReason: null, policy: TWO_RANKS };
const REJECTED: SourceAuthorityVersionView = { ...DRAFT, id: 'v3', version: 3, state: 'rejected', basedOnId: null, rejectedBy: 'sara', rejectedAt: '2026-11-02T06:00:00.000Z', rejectionReason: 'Wrong boundary' };
const PLANT: SourceAuthorityVersionView = { ...base, id: 'p1', version: 1, unitId: null, effectiveFrom: '1970-01-01T00:00:00.000Z', createdBy: null, approvedBy: null, approvedAt: null, notes: null, requestedEffectiveFrom: null, backdateReason: null, policy: { measurement: 'output', primarySource: 'pi_output_ef', fallback: { conditions: ['primary_missing'], source: 'pi_counter' } } };
const IN_FORCE: SourceAuthorityInForceView = { policyId: 'v1', version: 1, unitId: 'u1', effectiveFrom: base.effectiveFrom, notes: null, policy: MQTT_POLICY };

let calls: V2Call[] = [];
let nextCursor: string | null = null;

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (call.method === 'POST') return jsonResponse(path.endsWith('/source-authority/versions') ? 201 : 200, DRAFT);
  if (path.endsWith('/units')) return jsonResponse(200, listPage([{ id: 'u1', name: 'HDPE Extruder 1' }]));
  if (path.endsWith('/users/directory')) return jsonResponse(200, listPage([{ id: 'mina', name: 'Mina' }, { id: 'sara', name: 'Sara' }, { id: 'neda', name: 'Neda' }]));
  if (path.endsWith('/source-authority')) return jsonResponse(200, IN_FORCE);
  if (path.endsWith('/source-authority/versions')) return jsonResponse(200, listPage([REJECTED, DRAFT, base, PLANT], nextCursor));
  return undefined;
}

const show = (path = '/connectivity/source-authority?unitId=u1') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <SourceAuthorityPage />
        <UnsavedChangesDialogHost />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const findBlock = (id: string) =>
  waitFor(() => {
    const block = document.getElementById(`source-authority-version-${id}`);
    if (!block) throw new Error(`version ${id} not rendered yet`);
    return block;
  });

describe('page 58 — Source priority', () => {
  beforeEach(() => {
    declared = false;
    nextCursor = null;
    calls = stubV2Fetch(reply);
    actAs('SuperAdmin', 'admin-1');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin', 'user-1');
  });

  it('header and band: the eyebrow and title; the unit field in the band; Connectivity ↗ for SuperAdmin only', async () => {
    const first = show();
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Integration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Source priority' })).toBeInTheDocument();
    expect(within(header).queryByRole('link', { name: /Connectivity/ })).toBeNull();
    const band = screen.getByRole('group', { name: 'Source priority scope' });
    await waitFor(() => expect(within(band).getByRole('combobox', { name: 'Unit' })).toHaveAttribute('placeholder', 'HDPE Extruder 1'));
    expect(within(band).getByRole('link', { name: 'Connectivity' }).querySelector('[data-exit-glyph]')).not.toBeNull();
    first.unmount();
    actAs('production_accountant', 'sara-2');
    show();
    expect(within(screen.getByRole('group', { name: 'Source priority scope' })).queryByRole('link')).toBeNull();
  });

  it('one card: Versions with New version and one help; the first line says what applies; no In force now', async () => {
    show();
    const card = screen.getByRole('region', { name: 'Versions' });
    expect(within(card).getByTestId('authority-new')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    expect(screen.queryByRole('heading', { name: 'In force now' })).toBeNull();
    const line = await within(card).findByTestId('authority-in-force');
    expect(line).toHaveTextContent('Applies to HDPE Extruder 1: version 1 of this unit, since 17 Oct 05:30');
    expect(line.textContent).not.toContain('EXT1-Throughput');
  });

  it('states: one badge per version; scope neutral; the plant-wide version is not used for the unit', async () => {
    show();
    const unit = await findBlock('v1');
    const inForce = within(unit).getByTestId('authority-state');
    expect(inForce).toHaveTextContent('In force');
    expect(inForce.className).toContain('text-success');
    expect(within(unit).getByTestId('authority-scope-badge')).toHaveTextContent('This unit');
    expect(within(unit).getByTestId('authority-scope-badge').className).toContain('text-neutral');
    expect(within(await findBlock('v2')).getByTestId('authority-state')).toHaveTextContent('Waiting for production accounting');
    const rejected = await findBlock('v3');
    expect(within(rejected).getByTestId('authority-state')).toHaveTextContent('Rejected');
    await waitFor(() => expect(within(rejected).getByTestId('authority-decision')).toHaveTextContent('rejected by Sara · 2 Nov 09:30: Wrong boundary'));
    const plant = await findBlock('p1');
    expect(within(plant).getByTestId('authority-state')).toHaveTextContent('In force');
    expect(within(plant).getByTestId('authority-not-used')).toHaveTextContent('Not used for HDPE Extruder 1: this unit has its own version.');
  });

  it('audit facts: boundary and step-down, ranked sources with class labels, the basis version and both decision times', async () => {
    show();
    const draft = await findBlock('v2');
    expect(within(draft).getByTestId('authority-boundary-line')).toHaveTextContent('Boundary: reactor_outlet · A lower rank stands in when the better one is missing or stale');
    const sources = within(draft).getByTestId('authority-sources');
    expect(sources).toHaveTextContent('PI counter · FT-101.TOT — Calibrated primary totalizer');
    expect(sources).toHaveTextContent('PI counter · FT-102.TOT — Redundant measurement');
    expect(within(draft).getByTestId('authority-decision')).toHaveTextContent('· from version 1');
    const unit = await findBlock('v1');
    await waitFor(() => expect(within(unit).getByTestId('authority-decision')).toHaveTextContent('Drafted by Mina · 18 Oct 15:59 · approved by Sara · 18 Oct 16:20'));
    expect(document.body.textContent).not.toContain('calibrated primary');
  });

  it('declared note: under the band on a declared unit, none on a computed one', async () => {
    declared = true;
    const first = show();
    expect(await screen.findByTestId('authority-declared-note')).toHaveTextContent('Declared unit: period accounting takes the actual the OT system declares.');
    first.unmount();
    declared = false;
    show();
    expect(screen.queryByTestId('authority-declared-note')).toBeNull();
  });

  it('highlight: the block named by the address is highlighted and announced', async () => {
    show('/connectivity/source-authority?unitId=u1#source-authority-version-v2');
    const block = await findBlock('v2');
    await waitFor(() => expect(block.dataset.highlighted).toBe('true'));
    expect(screen.getByRole('status')).toHaveTextContent('Showing version 2.');
  });

  it('decisions: another accountant approves and rejects with a reason; the author sees both disabled with the reason beside them', async () => {
    actAs('production_accountant', 'sara-2');
    const first = show();
    const draft = await findBlock('v2');
    fireEvent.click(within(draft).getByRole('button', { name: 'Approve version 2' }));
    await waitFor(() => expect(calls.some((c) => c.url.pathname.endsWith('/v2/approve'))).toBe(true));
    fireEvent.click(within(draft).getByRole('button', { name: 'Reject…' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.change(within(dialog).getByTestId('wf-reason'), { target: { value: 'Wrong boundary' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject version' }));
    await waitFor(() => expect(calls.find((c) => c.url.pathname.endsWith('/v2/reject'))?.body).toMatchObject({ reason: 'Wrong boundary' }));
    first.unmount();
    actAs('production_accountant', 'neda');
    show();
    const own = await findBlock('v2');
    for (const name of ['Approve version 2', 'Reject…']) {
      const button = within(own).getByRole('button', { name });
      expect(button).toBeDisabled();
      expect(document.getElementById(button.getAttribute('aria-describedby') ?? '')).toHaveTextContent('You authored this: another approver must approve it (separation of duties).');
    }
  });

  it('editor: titled parts, 40 px selects, disabled reasons on one rank, Esc with a typed boundary asks first', async () => {
    actAs('integration_admin', 'mina');
    show();
    fireEvent.click(await screen.findByTestId('authority-new'));
    const sheet = await screen.findByRole('dialog');
    await within(sheet).findByTestId('authority-save');
    expect(Array.from(sheet.querySelectorAll('fieldset > legend.float-left')).map((legend) => legend.textContent).filter((text) => !text?.startsWith('Rank'))).toEqual(['Applies to', 'Boundary and step-down', 'Sources, best first', 'Commissioning backdate', 'Notes']);
    for (const select of within(sheet).getAllByRole('combobox')) if (select.tagName === 'SELECT') expect(select.className).toContain('h-10');
    const remove = within(sheet).getByRole('button', { name: 'Remove' });
    expect(remove).toBeDisabled();
    expect(document.getElementById(remove.getAttribute('aria-describedby') ?? '')).toHaveTextContent('A version needs at least one source.');
    expect(document.getElementById(within(sheet).getByRole('button', { name: 'Move up' }).getAttribute('aria-describedby') ?? '')).toHaveTextContent('Already first.');
    fireEvent.change(within(sheet).getByTestId('authority-boundary'), { target: { value: 'reactor_outlet_2' } });
    fireEvent.keyDown(sheet, { key: 'Escape' });
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Leave this page?');
  });

  it('truncation: a list with more versions says that the 100 newest are listed', async () => {
    nextCursor = 'more';
    show();
    expect(await screen.findByTestId('authority-truncated')).toHaveTextContent('The 100 newest versions are listed.');
  });
});
