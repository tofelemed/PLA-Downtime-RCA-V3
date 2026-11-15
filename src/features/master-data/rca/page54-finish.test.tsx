import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { RcaCauseView, RcaTemplateView, VerificationChecklistView } from '../api/master-data-types';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { RcaCausesPage } = await import('./causes-page');
const { RcaTemplateDetailPage } = await import('./template-detail-page');
const { ChecklistDetailPage } = await import('./checklist-detail-page');

/** Test data only: two HDPE-TRAIN causes, a template naming one active and one retired checklist. */
const REV = { rowVersion: 1, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z' };
const ACTIVE_CL: VerificationChecklistView = { id: 'c1', code: 'VC-BRG', name: 'Bearing checks', description: null, color: null, items: ['Vibration below limit'], isActive: true, ...REV };
const RETIRED_CL: VerificationChecklistView = { ...ACTIVE_CL, id: 'c2', code: 'VC-OLD', name: 'Old seal checks', isActive: false };
const TEMPLATE: RcaTemplateView = { id: 't1', name: 'Pump failure', category: 'Equipment failure', description: null, isActive: true, nodeCount: 0, checklistIds: ['c1', 'c2'], logicTree: [], ...REV };
const OTHER: RcaTemplateView = { ...TEMPLATE, id: 't2', name: 'Gearbox overheating', checklistIds: [] };
const CAUSE = { id: 'k1', code: 'PR-OVERLOAD', name: 'Process overload beyond the rated throughput', category: 'Process', isActive: true, activeChildren: 2, parentId: null, ...REV } as unknown as RcaCauseView;
const DESCRIPTION = 'Throughput above the rated 30 t/h for more than an hour';
/** Test data only: a three-level tree (level 0 opens by itself, level 1 is opened by the test). */
const DEEP_TREE = [
  {
    id: 'n1', name: 'Pump stops', code: 'N1', category: 'Equipment', description: null, note: null,
    children: [{ id: 'n2', name: 'Gearbox failure', code: 'N2', category: 'Equipment', description: null, note: null, children: [{ id: 'n3', name: 'Lubricant degraded', code: 'N3', category: 'Equipment', description: 'Oil past its change interval', note: null, children: [] }] }],
  },
] as unknown as RcaTemplateView['logicTree'];

const narrow = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

let calls: V2Call[] = [];
let failChildren = true;
let described = false;
let deepTree = false;
function reply(call: V2Call) {
  const path = call.url.pathname;
  if (call.method === 'PATCH') return jsonResponse(200, { ...TEMPLATE, checklistIds: ['c1'] });
  if (path.endsWith('/rca-templates/t1')) return jsonResponse(200, deepTree ? { ...TEMPLATE, nodeCount: 3, logicTree: DEEP_TREE } : TEMPLATE);
  if (path.endsWith('/rca-templates')) return jsonResponse(200, listPage([TEMPLATE, OTHER]));
  if (path.endsWith('/verification-checklists/c1')) return jsonResponse(200, ACTIVE_CL);
  if (path.endsWith('/verification-checklists')) return jsonResponse(200, listPage(call.url.searchParams.get('status') === 'active' ? [ACTIVE_CL] : [ACTIVE_CL, RETIRED_CL]));
  if (path.endsWith('/rca-causes') && call.url.searchParams.get('parentId')) {
    if (failChildren) return jsonResponse(500, { error: { code: 'INTERNAL', message: 'down' } });
    return jsonResponse(200, listPage([{ ...CAUSE, id: 'k2', code: 'PR-SURGE', name: 'Feed surge', activeChildren: 0, parentId: 'k1' }]));
  }
  if (path.endsWith('/rca-causes')) return jsonResponse(200, listPage([described ? { ...CAUSE, description: DESCRIPTION } : CAUSE]));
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

describe('page 54 — the layout items left out (owner D24)', () => {
  beforeEach(() => {
    actAs('manager_approver');
    failChildren = true;
    described = false;
    deepTree = false;
    calls = stubV2Fetch(reply);
    // the checkboxes measure themselves (Radix); jsdom has no ResizeObserver
    vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('W18 template band: a group "Template" with the combobox reading its name; no list link outside the tab row', async () => {
    show(<RcaTemplateDetailPage />, '/master-data/rca/templates/t1', '/master-data/rca/templates/:templateId');
    const band = await screen.findByRole('group', { name: 'Template' });
    const field = within(band).getByRole('combobox', { name: 'Template' }) as HTMLInputElement;
    expect(field.placeholder || field.value).toBe('Pump failure');
    expect(within(band).queryByRole('link')).toBeNull();
  });

  it('W18: the new template page has no band; the checklist page has its own', async () => {
    const { unmount } = show(<RcaTemplateDetailPage />, '/master-data/rca/templates/new', '/master-data/rca/templates/new');
    expect(await screen.findByRole('heading', { level: 1, name: 'New RCA template' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Template' })).toBeNull();
    unmount();
    show(<ChecklistDetailPage />, '/master-data/rca/checklists/c1', '/master-data/rca/checklists/:checklistId');
    const band = await screen.findByRole('group', { name: 'Checklist' });
    expect((within(band).getByRole('combobox', { name: 'Checklist' }) as HTMLInputElement).placeholder).toBe('Bearing checks');
  });

  it('W16: a ticked retired checklist shows by name with "Retired" and the reason; unticking sends checklistIds without it', async () => {
    show(<RcaTemplateDetailPage />, '/master-data/rca/templates/t1', '/master-data/rca/templates/:templateId');
    const picker = (await screen.findByText('Verification checklists', { selector: 'legend' })).closest('fieldset') as HTMLElement;
    const retired = await within(picker).findByRole('checkbox', { name: /Old seal checks/ });
    expect(retired).toBeChecked();
    expect(within(picker).getByText('Retired')).toBeInTheDocument();
    expect(within(picker).getByText('Retired checklists cannot stay on a template: untick it to save.')).toBeInTheDocument();
    fireEvent.click(retired);
    await waitFor(() => expect(within(picker).queryByText('Retired checklists cannot stay on a template: untick it to save.')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: /Save changes/ }));
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({ checklistIds: ['c1'] }));
  });

  it('W13: a failed sub-cause load says so and offers Retry, which loads them', async () => {
    show(<RcaCausesPage />, '/master-data/rca/causes');
    fireEvent.click(await screen.findByRole('button', { name: /Expand Process overload/ }));
    expect(await screen.findByText('Could not load the sub-causes.')).toBeInTheDocument();
    failChildren = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Feed surge')).toBeInTheDocument();
  });

  it('W13 phone rows (UI review 54.4): the name and the actions on line 1; code · category on line 2 across the row, below the actions', async () => {
    narrow();
    show(<RcaCausesPage />, '/master-data/rca/causes');
    const name = await screen.findByText('Process overload beyond the rated throughput');
    expect(name.className).not.toMatch(/truncate/);
    const second = screen.getByText('PR-OVERLOAD').closest('[data-testid="cause-node-meta"]') as HTMLElement;
    expect(second).not.toBeNull();
    expect(within(second).getByText('Process')).toBeInTheDocument();
    const actionsRow = screen.getByRole('button', { name: /Edit Process overload/ }).closest('[data-testid="cause-node-row"]') as HTMLElement;
    expect(actionsRow).toContainElement(name);
    expect(actionsRow).not.toContainElement(second);
    expect(actionsRow.parentElement).toBe(second.parentElement);
    expect(actionsRow.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('cause descriptions (UI review 54.3, owner D28): a reader sees each description read-only under the name, in the tree and in the search rows', async () => {
    actAs('reliability_engineer');
    described = true;
    const tree = show(<RcaCausesPage />, '/master-data/rca/causes');
    const line = await screen.findByText('Throughput above the rated 30 t/h for more than an hour');
    expect(line).toHaveAttribute('data-testid', 'cause-description');
    expect(line).toHaveClass('text-xs', 'text-muted-foreground');
    const name = screen.getByText('Process overload beyond the rated throughput');
    expect(name.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Edit / })).toBeNull();
    tree.unmount();
    show(<RcaCausesPage />, '/master-data/rca/causes?q=over');
    const table = await screen.findByRole('table', { name: 'Matching causes' });
    expect(await within(table).findByText('Throughput above the rated 30 t/h for more than an hour')).toHaveAttribute('data-testid', 'cause-description');
    expect(within(table).queryByRole('button', { name: /^Edit / })).toBeNull();
  });

  it('W13 logic tree phone rows (UI review 54.5): a level-2 node indents 24 px, its meta line holds code and category; the wide name carries its title', async () => {
    deepTree = true;
    narrow();
    const phone = show(<RcaTemplateDetailPage />, '/master-data/rca/templates/t1', '/master-data/rca/templates/:templateId');
    fireEvent.click(await screen.findByRole('button', { name: 'Expand Gearbox failure' }));
    const leaf = await screen.findByText('Lubricant degraded');
    const row = leaf.closest('[data-testid="logic-node-row"]') as HTMLElement;
    expect(row.parentElement).toHaveStyle({ paddingLeft: '24px' });
    const meta = within(row.parentElement as HTMLElement).getByTestId('logic-node-meta');
    expect(meta).toHaveTextContent('N3');
    expect(meta).toHaveTextContent('Equipment');
    expect(row).not.toContainElement(meta);
    phone.unmount();
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    show(<RcaTemplateDetailPage />, '/master-data/rca/templates/t1', '/master-data/rca/templates/:templateId');
    const wide = await screen.findByText('Gearbox failure');
    expect(wide).toHaveAttribute('title', 'Gearbox failure');
    expect(wide).toHaveClass('truncate');
  });

  it('W12 phone search: the matching causes stack in one column', async () => {
    narrow();
    show(<RcaCausesPage />, '/master-data/rca/causes?q=over');
    const table = await screen.findByRole('table', { name: 'Matching causes' });
    await within(table).findByText('PR-OVERLOAD');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    expect(within(table).getByTestId('cause-stacked')).toHaveTextContent('Process overload beyond the rated throughput');
  });
});
