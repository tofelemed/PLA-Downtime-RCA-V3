import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { RcaCauseView, RcaTemplateView, VerificationChecklistView } from '../api/master-data-types';
import { capabilitiesOf } from '@/features/auth/capabilities';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { libraryEmptyOf } from './library-empty';
import { causesHelp, checklistsHelp, logicTreeHelp, templatesHelp, CAUSES_INFO, CHECKLISTS_INFO, LOGIC_TREE_INFO, TEMPLATES_INFO } from './rca-library-help';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { RcaTemplatesPage } = await import('./templates-page');
const { ChecklistsPage } = await import('./checklists-page');
const { RcaTemplateDetailPage } = await import('./template-detail-page');
const { ChecklistDetailPage } = await import('./checklist-detail-page');
const { RcaCausesPage } = await import('./causes-page');

const REV = { rowVersion: 1, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z' };
const CHECKLIST: VerificationChecklistView = { id: 'c1', code: 'VC-BRG', name: 'Bearing checks', description: null, color: null, items: ['Vibration below limit'], isActive: true, ...REV };
const TREE = [{ id: 'n1', name: 'Seal leak', code: 'N1', category: 'Equipment' as const, description: 'Leak at the mechanical seal', note: 'Seen twice in 2025', children: [] }];
const TEMPLATE: RcaTemplateView = { id: 't1', name: 'Pump failure', category: null, description: null, isActive: true, nodeCount: 1, checklistIds: ['c1'], logicTree: TREE, ...REV };
const CAUSE: RcaCauseView = { id: 'k1', code: 'EQ-COOLING-RESTRICT', name: 'Cooling water flow restricted', description: null, category: 'Equipment', parentId: null, isActive: true, activeChildren: 0, ...REV };

let calls: V2Call[] = [];
function reply(call: V2Call) {
  const path = call.url.pathname;
  if (call.method === 'POST' && path.endsWith('/rca-templates')) return jsonResponse(201, { ...TEMPLATE, id: 't9', name: 'Seal failure' });
  if (path.endsWith('/rca-templates/t1')) return jsonResponse(200, TEMPLATE);
  if (path.endsWith('/rca-templates')) return jsonResponse(200, listPage([TEMPLATE, { ...TEMPLATE, id: 't2', name: 'Old pump', isActive: false }]));
  if (path.endsWith('/verification-checklists/c1')) return jsonResponse(200, CHECKLIST);
  if (call.method === 'PATCH' || call.method === 'PUT' || call.method === 'POST') return jsonResponse(200, CHECKLIST);
  if (path.endsWith('/verification-checklists')) return jsonResponse(200, listPage([CHECKLIST]));
  if (path.endsWith('/rca-causes')) return jsonResponse(200, listPage([CAUSE]));
  return undefined;
}

function Location() {
  const { pathname, search } = useLocation();
  return <span data-testid="location">{pathname + search}</span>;
}

const show = (node: JSX.Element, path: string, route = '*') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route} element={node} />
          {route !== '*' && <Route path="*" element={null} />}
        </Routes>
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const textOf = (help: ReturnType<typeof templatesHelp>) => JSON.stringify(help);

// Page 54 (owner D24): RCA library — header, band, card, status column, absence, empty words, access (Ask 54.1)
describe('page 54 · RCA library lists', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    calls = stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('owner 14 Dec: "Configuration" above "RCA library", the tabs top right; the filters and the actions in the card head', () => {
    show(<RcaTemplatesPage />, '/master-data/rca/templates');
    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('Configuration')).toBeInTheDocument();
    expect(within(banner).getByRole('heading', { level: 1, name: 'RCA library' })).toBeInTheDocument();
    expect(within(banner).getByRole('link', { name: 'Cause library' })).toBeInTheDocument();
    expect(within(banner).queryByRole('link', { name: 'New template' })).toBeNull();
    const card = screen.getByTestId('rca-templates');
    const filters = within(card).getByRole('group', { name: 'Templates filters' });
    expect(within(filters).getByRole('searchbox', { name: 'Search templates' })).toBeInTheDocument();
    expect(within(filters).getByRole('combobox', { name: 'Status' })).toHaveDisplayValue('Active');
    expect(within(card).getByRole('link', { name: 'New template' })).toHaveAttribute('href', '/master-data/rca/templates/new');
  });

  it('status column only for "Active and retired"; a null category reads "Not set"; rows hand the list over as back', async () => {
    const active = show(<RcaTemplatesPage />, '/master-data/rca/templates');
    const table = await screen.findByRole('table', { name: 'RCA templates' });
    await within(table).findByText('Pump failure');
    expect(within(table).queryByRole('columnheader', { name: 'Status' })).toBeNull();
    expect(within(table).getAllByText('Not set').length).toBeGreaterThan(0);
    active.unmount();
    show(<RcaTemplatesPage />, '/master-data/rca/templates?status=all&sort=name');
    const all = await screen.findByRole('table', { name: 'RCA templates' });
    await within(all).findByText('Old pump');
    expect(within(all).getByRole('columnheader', { name: 'Status' })).toBeInTheDocument();
    fireEvent.click(within(all).getByText('Pump failure'));
    expect(screen.getByTestId('location')).toHaveTextContent(`/master-data/rca/templates/t1?back=${encodeURIComponent('/master-data/rca/templates?status=all&sort=name')}`);
  });

  it('empty words follow the filters', () => {
    expect(libraryEmptyOf('template', { q: '', status: 'active' }).text).toBe('No active template yet.');
    expect(libraryEmptyOf('template', { q: '', status: 'retired' }).text).toBe('No retired template.');
    expect(libraryEmptyOf('template', { q: '', status: 'all' }).text).toBe('No template in this plant yet.');
    expect(libraryEmptyOf('template', { q: 'x', status: 'active' }).text).toBe('No template matches the search.');
  });

  it('checklists: no color dot; columns Code · Name · Items', async () => {
    show(<ChecklistsPage />, '/master-data/rca/checklists');
    const table = await screen.findByRole('table', { name: 'Verification checklists' });
    await within(table).findByText('Bearing checks');
    expect(table.querySelector('[style*="background"]')).toBeNull();
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent).filter(Boolean)).toEqual(['Code', 'Name', 'Items']);
  });

  it('access (Ask 54.1): reliability engineers read without write controls; manager approvers write; accountants are refused', async () => {
    actAs('reliability_engineer');
    const reader = show(<RcaTemplatesPage />, '/master-data/rca/templates');
    await screen.findByRole('table', { name: 'RCA templates' });
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'New template' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Import' })).toBeNull();
    expect(screen.getByTestId('read-only-hint')).toBeInTheDocument();
    reader.unmount();
    actAs('manager_approver');
    const writer = show(<RcaTemplatesPage />, '/master-data/rca/templates');
    expect(screen.getByRole('link', { name: 'New template' })).toBeInTheDocument();
    writer.unmount();
    actAs('production_accountant');
    show(<RcaTemplatesPage />, '/master-data/rca/templates');
    expect(screen.getByText('Your roles in this plant do not include RCA library.')).toBeInTheDocument();
  });

  it.each([
    ['reliability_engineer', true],
    ['manager_approver', true],
    ['master_data_admin', true],
    ['production_accountant', false],
    ['operator', false],
  ])('canReachRcaLibrary for %s is %s', (role, reach) => {
    expect(capabilitiesOf([role]).canReachRcaLibrary).toBe(reach);
  });

  it('cause tree (owner 14 Dec): a tree table under a grey head; the name first, the code in its own column with its full code as title', async () => {
    show(<RcaCausesPage />, '/master-data/rca/causes');
    const code = await screen.findByText('EQ-COOLING-RESTRICT');
    expect(code).toHaveClass('truncate', 'font-mono');
    expect(code).toHaveAttribute('title', 'EQ-COOLING-RESTRICT');
    expect(screen.getByTestId('cause-tree-head')).toHaveTextContent('NameCodeCategoryDescription');
    const row = screen.getByTestId('cause-node-row');
    expect(within(row).getByTestId('cause-name').compareDocumentPosition(code) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(screen.getByTestId('rca-causes')).getByRole('button', { name: 'Add cause' })).toBeInTheDocument();
  });

  it('helps (UI review 54.2): "investigation" for the record, never "RCA"; the checklists help no longer promises a confirmation', () => {
    const sectionTexts = (help: ReturnType<typeof templatesHelp>) => (help.sections ?? []).map((section) => String(section.text ?? ''));
    for (const help of [templatesHelp(), causesHelp(), checklistsHelp()]) {
      for (const text of sectionTexts(help)) expect(text).not.toMatch(/\bRCA/);
    }
    expect(TEMPLATES_INFO).toBe('Logic trees an investigation can start from, with the verification checklists they name.');
    expect(CAUSES_INFO).toBe('Causes investigations pick from, by category and as a tree.');
    expect(CHECKLISTS_INFO).toBe('Checks a template names for verifying a fix.');
    expect(textOf(checklistsHelp())).not.toMatch(/confirm/);
  });

  it('helps (UI review 54.7): what export covers, how sub-causes run, move, retire and import rules, and retiring', () => {
    const section = (help: ReturnType<typeof templatesHelp>, heading: string) => (help.sections ?? []).find((s) => s.heading === heading)?.text;
    expect(section(templatesHelp(), 'Import and export')).toMatch(/every template, active and retired, whatever the band shows/);
    expect(section(templatesHelp(), 'Import and export')).toMatch(/checklists a template names are not in the file/);
    expect(section(templatesHelp(), 'Retiring')).toMatch(/Reset to template/);
    expect(section(causesHelp(), 'What it shows')).toMatch(/Sub-causes run by code, whatever the sort/);
    expect(section(causesHelp(), 'Moving and retiring')).toMatch(/moves with its sub-causes/);
    expect(section(causesHelp(), 'Moving and retiring')).toMatch(/active sub-causes cannot be retired/);
    expect(section(causesHelp(), 'Moving and retiring')).toMatch(/restored only under an active parent/);
    expect(section(causesHelp(), 'Import and export')).toMatch(/unknown category becomes Equipment/);
    expect(section(checklistsHelp(), 'Retiring')).toMatch(/cannot be saved until/);
  });

  it('helps: today\'s sentences, checklists not used yet (Ask 54.2), no code words', () => {
    expect(textOf(templatesHelp())).toContain(TEMPLATES_INFO);
    expect(textOf(causesHelp())).toContain(CAUSES_INFO);
    expect(textOf(checklistsHelp())).toContain(CHECKLISTS_INFO);
    expect(textOf(logicTreeHelp())).toContain(LOGIC_TREE_INFO);
    expect(textOf(checklistsHelp())).toContain('No investigation reads them yet');
    expect(textOf(templatesHelp())).toContain('Reset to template');
    expect(textOf(logicTreeHelp())).toContain('unverified');
    expect(textOf(causesHelp())).toContain('not a root cause');
    // the card sentences are checked on their own above; every other word follows the glossary
    const own = (help: ReturnType<typeof templatesHelp>) => [TEMPLATES_INFO, CAUSES_INFO, CHECKLISTS_INFO, LOGIC_TREE_INFO].reduce((text, info) => text.split(info).join(''), textOf(help));
    for (const help of [templatesHelp(), causesHelp(), checklistsHelp(), logicTreeHelp()]) expect(own(help)).not.toMatch(/server|upsert|payload|RCAs/);
  });
});

describe('page 54 · template and checklist pages', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    calls = stubV2Fetch(reply);
    vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('template (owner 14 Dec): "RCA library › Pump failure"; Details facts and the logic tree read-only; Edit and Retire top right', async () => {
    show(<RcaTemplateDetailPage />, '/master-data/rca/templates/t1', '/master-data/rca/templates/:templateId');
    const banner = screen.getByRole('banner');
    expect(await within(banner).findByRole('heading', { level: 1, name: 'Pump failure' })).toBeInTheDocument();
    expect(within(banner).getByRole('link', { name: 'RCA library' })).toHaveAttribute('href', '/master-data/rca/templates');
    expect(within(banner).getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(within(banner).getByRole('button', { name: 'Retire template' })).toBeInTheDocument();
    expect(screen.getByTestId('template-facts')).toHaveTextContent('CategoryNot set');
    expect(screen.queryByRole('textbox')).toBeNull();
    const detail = await screen.findByTestId('node-detail');
    expect(detail).toHaveTextContent('Leak at the mechanical seal');
    expect(detail).toHaveTextContent('Note: Seen twice in 2025');
    fireEvent.click(within(banner).getByRole('button', { name: 'Edit' }));
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Pump failure');
    expect(screen.getByRole('button', { name: 'Add top-level node' })).toBeInTheDocument();
    expect(within(banner).queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('new template (owner 14 Dec): "RCA library › New template", a step form Details · Checklists · Logic tree · Review; the create body as before', async () => {
    show(<RcaTemplateDetailPage />, '/master-data/rca/templates/new', '/master-data/rca/templates/new');
    expect(within(screen.getByRole('banner')).getByRole('heading', { level: 1, name: 'New template' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retire template' })).toBeNull();
    for (const step of ['Details', 'Checklists', 'Logic tree', 'Review']) expect(screen.getAllByText(step).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Seal failure' } });
    fireEvent.change(screen.getByLabelText(/^Category/), { target: { value: 'Equipment failure' } });
    for (let step = 0; step < 3; step += 1) fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByTestId('template-review')).toHaveTextContent('Seal failure');
    fireEvent.click(screen.getByRole('button', { name: 'Create template' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST' && call.url.pathname.endsWith('/rca-templates'))).toBe(true));
    const body = calls.find((call) => call.method === 'POST')?.body ?? {};
    expect(Object.keys(body).sort()).toEqual(['category', 'checklistIds', 'description', 'logicTree', 'name']);
    expect(await screen.findByTestId('step-result-success')).toBeInTheDocument();
  });

  it('checklist (Ask 54.3): facts and items; Edit opens one form with two framed cards; no color is sent', async () => {
    show(<ChecklistDetailPage />, '/master-data/rca/checklists/c1', '/master-data/rca/checklists/:checklistId');
    const banner = screen.getByRole('banner');
    expect(await within(banner).findByRole('heading', { level: 1, name: 'Bearing checks' })).toBeInTheDocument();
    expect(screen.getByTestId('checklist-facts')).toHaveTextContent('VC-BRG');
    expect(screen.getByTestId('checklist-items')).toHaveTextContent('Vibration below limit');
    expect(screen.queryByText(/Badge color/)).toBeNull();
    fireEvent.click(within(banner).getByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Details' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Items' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Bearing checks 2' } });
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));
    await waitFor(() => expect(calls.some((call) => call.method !== 'GET' && call.url.pathname.includes('verification-checklists'))).toBe(true));
    const write = calls.find((call) => call.method !== 'GET' && call.url.pathname.includes('verification-checklists'));
    expect(write?.body).not.toHaveProperty('color');
  });

  it('new checklist: "New checklist" as a step form; the code is proposed from the name (S7)', () => {
    show(<ChecklistDetailPage />, '/master-data/rca/checklists/new', '/master-data/rca/checklists/new');
    expect(within(screen.getByRole('banner')).getByRole('heading', { level: 1, name: 'New checklist' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Bearing checks' } });
    expect(screen.getByLabelText(/^Code/)).toHaveValue('BEARING-CHECKS');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('button', { name: 'Add item' })).toBeInTheDocument();
  });
});
