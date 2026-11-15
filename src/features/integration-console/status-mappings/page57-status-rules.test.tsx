import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { SourceStatusMappingView } from '@/api/v2/types/status-mappings';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';
import { actAs } from '@/test/acting-user';
import { jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
let wide = true;
vi.mock('@/features/ux-kit/use-media-query', () => ({ useMediaQuery: (query: string, fallback: boolean) => (query === '(min-width: 640px)' ? wide : fallback) }));

const { StatusMappingsPage } = await import('./status-mappings-page');

const base: SourceStatusMappingView = {
  id: 'm1', sourceSystem: 'lims', version: 1, state: 'approved',
  statuses: [{ status: 'AUTHORIZED', released: true }, { status: 'COMPLETED', released: false }],
  effectiveFrom: '2026-01-01T00:00:00.000Z', effectiveTo: null,
  createdBy: 'author-0', createdByName: 'Sara', createdAt: '2026-01-01T00:00:00.000Z', approvedBy: 'owner-1', approvedByName: 'Reza', approvedAt: '2026-01-02T00:00:00.000Z',
  inForce: true, notes: null,
};
const LIMS_V2: SourceStatusMappingView = { ...base, id: 'm2', version: 2, state: 'draft', createdBy: 'author-1', createdByName: 'Neda', createdAt: '2026-11-14T05:12:00.000Z', approvedBy: null, approvedByName: null, approvedAt: null, inForce: false };
const IMPORT_V1: SourceStatusMappingView = { ...base, id: 'i1', sourceSystem: 'import', effectiveTo: '2026-10-01T00:00:00.000Z', inForce: false, statuses: [{ status: 'COMPLETED', released: true }] };
const IMPORT_V2: SourceStatusMappingView = { ...base, id: 'i2', sourceSystem: 'import', version: 2, effectiveFrom: '2026-10-01T00:00:00.000Z', statuses: [{ status: 'RELEASED', released: true }] };
const RETIRED: SourceStatusMappingView = { ...LIMS_V2, id: 'm3', version: 3, state: 'retired', retiredBy: 'owner-1', retiredByName: 'Sara', retiredAt: '2026-11-14T06:50:00.000Z', retirementReason: 'Wrong workflow' };

let items: SourceStatusMappingView[] = [];
let calls: V2Call[] = [];

function reply(call: V2Call) {
  if (call.method === 'POST') return jsonResponse(call.url.pathname.endsWith('/source-status-mappings') ? 201 : 200, { ...LIMS_V2, state: call.url.pathname.endsWith('/retire') ? 'retired' : 'approved' });
  return jsonResponse(200, { items });
}

const show = (path = '/connectivity/source-status') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <StatusMappingsPage />
        <UnsavedChangesDialogHost />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const versionBlock = (id: string) => document.getElementById(`status-mapping-${id}`) as HTMLElement;

/** Waits for a version block to render (the list loads first). */
const findBlock = (id: string) =>
  waitFor(() => {
    const block = document.getElementById(`status-mapping-${id}`);
    if (!block) throw new Error(`version ${id} not rendered yet`);
    return block;
  });

describe('page 57 — Source status rules', () => {
  beforeEach(() => {
    wide = true;
    items = [IMPORT_V2, IMPORT_V1, LIMS_V2, base];
    calls = stubV2Fetch(reply);
    actAs('SuperAdmin', 'admin-1');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin', 'user-1');
  });

  it('header: the eyebrow and the title; no back link; New source only in the card; one help button', async () => {
    show();
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Integration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Source status rules' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Connectivity/ })).toBeNull();
    expect(within(header).queryByText('New source')).toBeNull();
    const card = screen.getByRole('region', { name: 'Sources' });
    expect(within(card).getByTestId('mapping-new-source')).toBeInTheDocument();
    await screen.findAllByTestId('mapping-version');
    expect(screen.getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
  });

  it('one card titled "Sources" (UI review 57.3), not the page title again: two h3 parts in the server order, the help keeps its title', async () => {
    show();
    await screen.findAllByTestId('mapping-version');
    expect(screen.queryByRole('region', { name: 'Source status rules' })).toBeNull();
    const card = screen.getByRole('region', { name: 'Sources' });
    expect(within(card).getByRole('heading', { level: 2, name: 'Sources' })).toBeInTheDocument();
    expect(within(card).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['API and file imports (import)', 'lims']);
    fireEvent.click(within(card).getByRole('button', { name: /^About this card: / }));
    const help = await screen.findByRole('dialog');
    expect(within(help).getByText('About source status rules')).toBeInTheDocument();
    expect(help).toHaveTextContent('marks its released (authorized final) record');
    expect(help.textContent).not.toMatch(/authoris/);
  });

  it('states: one badge per version, In force success, Waiting info, Ended neutral', async () => {
    show();
    await screen.findAllByTestId('mapping-version');
    const inForce = within(versionBlock('m1')).getByTestId('mapping-in-force');
    expect(inForce).toHaveTextContent('In force');
    expect(inForce.className).toContain('text-success');
    expect(inForce.querySelector('svg')).not.toBeNull();
    const waiting = within(versionBlock('m2')).getByTestId('mapping-state');
    expect(waiting).toHaveTextContent('Waiting for the source owner');
    expect(waiting.className).toContain('text-info');
    expect(within(versionBlock('i1')).getByTestId('mapping-state')).toHaveTextContent('Ended');
    for (const block of screen.getAllByTestId('mapping-version')) expect(within(block).queryByText('Approved')).toBeNull();
  });

  it('rules facts: Released and Not released, no arrow', async () => {
    show();
    await screen.findAllByTestId('mapping-version');
    const rules = within(versionBlock('m1')).getByTestId('mapping-rules');
    expect(rules).toHaveTextContent('Released:AUTHORIZED');
    expect(rules).toHaveTextContent('Not released:COMPLETED');
    expect(rules.textContent).not.toContain('→');
  });

  it('dates (UI review 57.5): the short plant form; who drafted and when, then who approved and when, in that order', async () => {
    show();
    await screen.findAllByTestId('mapping-version');
    expect(within(versionBlock('m1')).getByTestId('mapping-interval')).toHaveTextContent('From 1 Jan 03:30 · no end');
    expect(within(versionBlock('m1')).getByTestId('mapping-decision')).toHaveTextContent('Drafted by Sara · 1 Jan 03:30 · approved by Reza · 2 Jan 03:30');
    expect(within(versionBlock('m2')).getByTestId('mapping-decision')).toHaveTextContent(/^Drafted by Neda · 14 Nov 08:42$/);
  });

  it('one primary (UI review 57.6): while a draft waits for this reader, Approve is the primary and New source is outline', async () => {
    const primaries = (card: HTMLElement) => within(card).getAllByRole('button').filter((button) => button.className.includes('bg-primary'));
    actAs('production_accountant', 'owner-2');
    const first = show();
    await findBlock('m2');
    const card = screen.getByRole('region', { name: 'Sources' });
    expect(primaries(card).map((button) => button.textContent)).toEqual(['Approve version 2']);
    expect(within(card).getByTestId('mapping-new-source').className).toContain('border-input');
    first.unmount();
    actAs('production_accountant', 'author-1');
    const second = show();
    await findBlock('m2');
    expect(within(screen.getByRole('region', { name: 'Sources' })).getByTestId('mapping-new-source').className).toContain('bg-primary');
    second.unmount();
    items = [base];
    actAs('production_accountant', 'owner-2');
    show();
    await findBlock('m1');
    expect(primaries(screen.getByRole('region', { name: 'Sources' })).map((button) => button.textContent)).toEqual(['New source']);
  });

  it('who does what (UI review 57.8): integration administrators draft through the API; a source owner or a SuperAdmin retires their drafts', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Sources' }));
    const help = await screen.findByRole('dialog');
    expect(help).toHaveTextContent('integration administrators draft through the API');
    expect(help).toHaveTextContent('a source owner or a SuperAdmin retires');
  });

  it('approve and its reason: another source owner approves; the author sees the reason; a SuperAdmin author approves', async () => {
    actAs('production_accountant', 'owner-2');
    const first = show();
    fireEvent.click(await within(await findBlock('m2')).findByRole('button', { name: 'Approve version 2' }));
    await waitFor(() => expect(calls.some((c) => c.url.pathname.endsWith('/m2/approve'))).toBe(true));
    first.unmount();
    actAs('production_accountant', 'author-1');
    const second = show();
    const own = await within(await findBlock('m2')).findByRole('button', { name: 'Approve version 2' });
    expect(own).toBeDisabled();
    expect(document.getElementById(own.getAttribute('aria-describedby') ?? '')).toHaveTextContent('You authored this: another approver must approve it (separation of duties).');
    second.unmount();
    actAs('SuperAdmin', 'author-1');
    show();
    expect(await within(await findBlock('m2')).findByRole('button', { name: 'Approve version 2' })).toBeEnabled();
  });

  it('retire: the author retires with a required reason; a retired version says who, when and why; a reader has no Retire', async () => {
    actAs('integration_admin', 'author-1');
    const first = show();
    const trigger = await within(await findBlock('m2')).findByRole('button', { name: 'Retire…' });
    // UI review 57.7: the shared trigger has the default 40 px button size, as Approve beside it
    expect(trigger.className).toContain('h-10');
    expect(trigger.className).not.toContain('h-9');
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Retire version 2 of lims?')).toBeInTheDocument();
    const confirm = within(dialog).getByRole('button', { name: 'Retire version' });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByTestId('wf-reason'), { target: { value: 'Wrong workflow' } });
    fireEvent.click(confirm);
    await waitFor(() => expect(calls.some((c) => c.url.pathname.endsWith('/m2/retire'))).toBe(true));
    const post = calls.find((c) => c.url.pathname.endsWith('/m2/retire'));
    expect(post?.body).toEqual({ reason: 'Wrong workflow' });
    expect(post?.headers.get('Idempotency-Key')).toBeTruthy();
    first.unmount();
    items = [RETIRED, LIMS_V2, base];
    actAs('viewer', 'viewer-1');
    show();
    const retired = await findBlock('m3');
    expect(within(retired).getByTestId('mapping-state')).toHaveTextContent('Retired');
    expect(within(retired).getByTestId('mapping-retired')).toHaveTextContent('Retired by Sara · 14 Nov 10:20: Wrong workflow');
    expect(screen.queryByRole('button', { name: 'Retire…' })).toBeNull();
  });

  it('highlight: the version named by the address is highlighted and announced', async () => {
    show('/connectivity/source-status#status-mapping-m2');
    await findBlock('m2');
    await waitFor(() => expect(versionBlock('m2').dataset.highlighted).toBe('true'));
    expect(screen.getByRole('status')).toHaveTextContent('Showing version 2 of lims.');
  });

  it('empty: the empty state inside the card, New source still in its head', async () => {
    items = [];
    actAs('integration_admin', 'admin-1');
    show();
    const card = screen.getByRole('region', { name: 'Sources' });
    expect(await within(card).findByTestId('mapping-empty')).toHaveTextContent('No source status rules yetWithout an approved version a source releases nothing.');
    expect(within(card).getByTestId('mapping-new-source')).toBeInTheDocument();
  });

  it('draft form: four parts, 40 px inputs, the last row cannot go, Cancel with a typed status asks first; the body is unchanged', async () => {
    actAs('integration_admin', 'admin-1');
    show();
    fireEvent.click(await screen.findByTestId('mapping-new-source'));
    const dialog = await screen.findByTestId('mapping-draft-dialog');
    expect(Array.from(dialog.querySelectorAll('legend.float-left')).map((legend) => legend.textContent)).toEqual(['Source', 'When it applies', 'Statuses', 'Notes']);
    expect(within(dialog).getByLabelText('Source system').className).not.toContain('h-9');
    expect(within(dialog).getByTestId('mapping-status').className).not.toContain('h-9');
    expect(within(dialog).getByText('Released (authorized final record)')).toBeInTheDocument();
    expect(dialog.textContent).not.toMatch(/authoris/);
    const remove = within(dialog).getByRole('button', { name: 'Remove' });
    expect(remove).toBeDisabled();
    expect(document.getElementById(remove.getAttribute('aria-describedby') ?? '')).toHaveTextContent('A version needs at least one status.');
    fireEvent.change(within(dialog).getByTestId('mapping-status'), { target: { value: 'RELEASED' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Leave this page?');
  });

  it('phone: the rules facts are one column', async () => {
    wide = false;
    show();
    await screen.findAllByTestId('mapping-version');
    expect(within(versionBlock('m1')).getByTestId('mapping-rules').className).toContain('sm:grid-cols-2');
    expect(within(versionBlock('m1')).getByTestId('mapping-rules').className).not.toMatch(/(^| )grid-cols-2/);
  });
});
