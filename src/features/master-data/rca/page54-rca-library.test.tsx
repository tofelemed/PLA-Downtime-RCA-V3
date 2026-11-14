import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { RcaTemplateView, VerificationChecklistView } from '../api/master-data-types';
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

const REV = { rowVersion: 1, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z' };
const CHECKLIST: VerificationChecklistView = { id: 'c1', code: 'VC-BRG', name: 'Bearing checks', description: null, color: null, items: ['Vibration below limit'], isActive: true, ...REV };
const TREE = [{ id: 'n1', name: 'Seal leak', code: 'N1', category: 'Equipment' as const, description: 'Leak at the mechanical seal', note: 'Seen twice in 2025', children: [] }];
const TEMPLATE: RcaTemplateView = { id: 't1', name: 'Pump failure', category: null, description: null, isActive: true, nodeCount: 1, checklistIds: ['c1'], logicTree: TREE, ...REV };

let calls: V2Call[] = [];
function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/rca-templates/t1')) return jsonResponse(200, TEMPLATE);
  if (path.endsWith('/rca-templates')) return jsonResponse(200, listPage([TEMPLATE, { ...TEMPLATE, id: 't2', name: 'Old pump', isActive: false }]));
  if (path.endsWith('/verification-checklists/c1')) return jsonResponse(200, CHECKLIST);
  if (call.method === 'PATCH' || call.method === 'PUT' || call.method === 'POST') return jsonResponse(200, CHECKLIST);
  if (path.endsWith('/verification-checklists')) return jsonResponse(200, listPage([CHECKLIST]));
  return undefined;
}

const show = (node: JSX.Element, path: string, route = '*') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route} element={node} />
        </Routes>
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

  it('header and band: "Configuration" above "RCA templates"; the band before the card; the actions in the card head', () => {
    show(<RcaTemplatesPage />, '/master-data/rca/templates');
    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('Configuration')).toBeInTheDocument();
    expect(within(banner).getByRole('heading', { level: 1, name: 'RCA templates' })).toBeInTheDocument();
    const band = screen.getByRole('group', { name: 'Templates scope' });
    expect(within(band).getByRole('searchbox', { name: 'Search templates' })).toBeInTheDocument();
    expect(within(band).getByRole('combobox', { name: 'Status' })).toHaveDisplayValue('Active');
    const card = screen.getByTestId('rca-templates');
    expect(band.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(card).getByRole('link', { name: 'Add template' })).toHaveAttribute('href', '/master-data/rca/templates/new');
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
    expect(within(all).getByRole('link', { name: 'Pump failure' }).getAttribute('href')).toContain('back=');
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
    expect(screen.queryByRole('link', { name: 'Add template' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Import' })).toBeNull();
    reader.unmount();
    actAs('manager_approver');
    const writer = show(<RcaTemplatesPage />, '/master-data/rca/templates');
    expect(screen.getByRole('link', { name: 'Add template' })).toBeInTheDocument();
    writer.unmount();
    actAs('production_accountant');
    show(<RcaTemplatesPage />, '/master-data/rca/templates');
    expect(screen.getByText('Your roles in this plant do not include RCA templates.')).toBeInTheDocument();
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

  it('helps: today\'s sentences, checklists not used yet (Ask 54.2), no code words', () => {
    expect(textOf(templatesHelp())).toContain(TEMPLATES_INFO);
    expect(textOf(causesHelp())).toContain(CAUSES_INFO);
    expect(textOf(checklistsHelp())).toContain(CHECKLISTS_INFO);
    expect(textOf(logicTreeHelp())).toContain(LOGIC_TREE_INFO);
    expect(textOf(checklistsHelp())).toContain('No investigation reads them yet');
    expect(textOf(templatesHelp())).toContain('Reset to template');
    expect(textOf(logicTreeHelp())).toContain('unverified');
    expect(textOf(causesHelp())).toContain('not a root cause');
    // today's sentences stay word for word (they say "RCA"); every other word follows the glossary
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

  it('template: title "RCA template"; framed Details and Logic tree; node description and note read-only (Ask 54.4)', async () => {
    show(<RcaTemplateDetailPage />, '/master-data/rca/templates/t1', '/master-data/rca/templates/:templateId');
    expect(within(screen.getByRole('banner')).getByRole('heading', { level: 1, name: 'RCA template' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'About this card: Details' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'About this card: Logic tree' })).toBeInTheDocument();
    const detail = await screen.findByTestId('node-detail');
    expect(detail).toHaveTextContent('Leak at the mechanical seal');
    expect(detail).toHaveTextContent('Note: Seen twice in 2025');
  });

  it('new template: "New RCA template", no Retire', () => {
    show(<RcaTemplateDetailPage />, '/master-data/rca/templates/new', '/master-data/rca/templates/new');
    expect(within(screen.getByRole('banner')).getByRole('heading', { level: 1, name: 'New RCA template' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retire template' })).toBeNull();
  });

  it('checklist (Ask 54.3): "Badge color" disabled with its reason; two framed cards; no color is sent', async () => {
    show(<ChecklistDetailPage />, '/master-data/rca/checklists/c1', '/master-data/rca/checklists/:checklistId');
    const color = await screen.findByLabelText('Badge color');
    expect(color).toBeDisabled();
    expect(document.getElementById(color.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Colors come from the Traverse design system.');
    expect(screen.getByRole('heading', { level: 2, name: 'Details' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Items' })).toBeInTheDocument();
    const name = screen.getByLabelText(/^Name/);
    fireEvent.change(name, { target: { value: 'Bearing checks 2' } });
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));
    await waitFor(() => expect(calls.some((call) => call.method !== 'GET' && call.url.pathname.includes('verification-checklists'))).toBe(true));
    const write = calls.find((call) => call.method !== 'GET' && call.url.pathname.includes('verification-checklists'));
    expect(write?.body).not.toHaveProperty('color');
  });

  it('new checklist: "New verification checklist"', () => {
    show(<ChecklistDetailPage />, '/master-data/rca/checklists/new', '/master-data/rca/checklists/new');
    expect(within(screen.getByRole('banner')).getByRole('heading', { level: 1, name: 'New verification checklist' })).toBeInTheDocument();
  });
});
