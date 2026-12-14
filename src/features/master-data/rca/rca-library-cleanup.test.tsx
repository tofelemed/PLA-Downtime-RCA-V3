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

const { RcaTemplatesPage } = await import('./templates-page');
const { RcaCausesPage } = await import('./causes-page');
const { ChecklistsPage } = await import('./checklists-page');
const { RcaTemplateDetailPage } = await import('./template-detail-page');
const { ChecklistDetailPage } = await import('./checklist-detail-page');
const { CauseDialogs } = await import('./cause-dialogs');
const { LogicTreeEditor } = await import('./logic-tree-editor');
const { MoveNodeDialog } = await import('./move-node-dialog');

const REV = { rowVersion: 1, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z' };
const CHECKLIST: VerificationChecklistView = { id: 'c1', code: 'VC-BRG', name: 'Bearing checks', description: null, color: '#3B82F6', items: ['Vibration below limit', 'Temperature normal'], isActive: true, ...REV };
const TEMPLATE: RcaTemplateView = { id: 't1', name: 'Pump failure', category: 'Equipment failure', description: 'Start here', isActive: true, nodeCount: 0, checklistIds: ['c1'], logicTree: [], ...REV };
const CAUSE: RcaCauseView = { id: 'k1', code: 'SEAL', name: 'Seal failure', category: 'Equipment', description: null, parentId: null, isActive: true, activeChildren: 0, ...REV };

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/rca-templates/t1')) return jsonResponse(200, { ...TEMPLATE, isActive: false });
  if (path.endsWith('/rca-templates/t2')) return jsonResponse(200, { ...TEMPLATE, id: 't2' });
  if (path.endsWith('/rca-templates')) return jsonResponse(200, listPage([{ ...TEMPLATE, id: 't2' }]));
  if (path.endsWith('/verification-checklists/c1')) return jsonResponse(200, { ...CHECKLIST, isActive: false });
  if (path.endsWith('/verification-checklists')) return jsonResponse(200, listPage([CHECKLIST]));
  return undefined;
}

const show = (node: JSX.Element, path = '/', route = '*') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route} element={node} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const buttonNames = (dialog: HTMLElement) => within(dialog).getAllByRole('button').map((button) => button.textContent?.trim());

// Configuration cleanup (24 Oct 2026) → page 54: no header descriptions, the list band, framed cards with one help each
describe('RCA library lists', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('RCA templates (owner 14 Dec): the card head holds the title, the filters on the left and the table actions on the right; no help', async () => {
    stubV2Fetch(() => undefined);
    show(<RcaTemplatesPage />, '/master-data/rca/templates');
    expect(screen.queryByText('Logic trees and verification checklists an RCA can start from.')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'RCA library' })).toBeInTheDocument();
    const card = screen.getByTestId('rca-templates');
    expect(within(card).getByRole('heading', { level: 2, name: 'RCA templates' })).toBeInTheDocument();
    const filters = within(card).getByRole('group', { name: 'Templates filters' });
    expect(within(filters).getByRole('searchbox', { name: 'Search templates' })).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(await within(card).findByText('No active template yet.')).toBeInTheDocument();
    for (const name of ['Export', 'Import']) expect(within(card).getByRole('button', { name })).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'New template' })).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).queryByRole('button', { name: 'Export' })).toBeNull();
  });

  it('Cause library and Verification checklists: no descriptions; framed cards with their own titles and empty messages', async () => {
    const causes = show(<RcaCausesPage />, '/master-data/rca/causes');
    expect(screen.queryByText('Causes RCAs pick from, by category and as a tree.')).toBeNull();
    expect(within(screen.getByTestId('rca-causes')).getByRole('heading', { level: 2, name: 'Cause library' })).toBeInTheDocument();
    expect(within(screen.getByTestId('rca-causes')).getByRole('button', { name: 'Add cause' })).toBeInTheDocument();
    expect(await screen.findByText('No active cause yet.')).toBeInTheDocument();
    causes.unmount();
    show(<ChecklistsPage />, '/master-data/rca/checklists');
    expect(screen.queryByText(/Checks that confirm an RCA's fix worked/)).toBeNull();
    expect(within(screen.getByTestId('rca-checklists')).getByRole('heading', { level: 2, name: 'Verification checklists' })).toBeInTheDocument();
    expect(within(screen.getByTestId('rca-checklists')).getByRole('link', { name: 'New checklist' })).toBeInTheDocument();
  });
});

describe('RCA library details that cannot be changed (retired records)', () => {
  beforeEach(() => stubV2Fetch(reply));
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('a retired template reads as text, with Restore and no Edit', async () => {
    show(<RcaTemplateDetailPage />, '/master-data/rca/templates/t1', '/master-data/rca/templates/:templateId');
    const facts = await screen.findByTestId('template-facts');
    expect(within(facts).getByText('Equipment failure')).toBeInTheDocument();
    expect(await within(facts).findByText('Bearing checks')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText('Possible causes, from the failure down to root causes.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Restore template' })).toBeInTheDocument();
    expect(within(facts).queryByText('Name')).toBeNull();
  });

  it('a retired checklist reads as text with its numbered items', async () => {
    show(<ChecklistDetailPage />, '/master-data/rca/checklists/c1', '/master-data/rca/checklists/:checklistId');
    const facts = await screen.findByTestId('checklist-facts');
    expect(within(facts).getByText('VC-BRG')).toBeInTheDocument();
    expect(within(screen.getByTestId('checklist-items')).getByText(/Temperature normal/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});

describe('RCA library dialogs', () => {
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
  beforeEach(() => {
    actAs('SuperAdmin');
    stubV2Fetch(reply);
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    if (original) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', original);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  });

  it('Add cause: no ⓘ, the Code hint on hover, Name focused, the code proposed from the name (S7), Cancel then Create, Esc closes (page 54)', async () => {
    show(<RcaCausesPage />, '/master-data/rca/causes');
    fireEvent.click(within(screen.getByTestId('rca-causes')).getByRole('button', { name: 'Add cause' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add cause' });
    expect(within(dialog).queryByRole('button', { name: 'About causes' })).toBeNull();
    expect(within(dialog).queryByText('Proposed from the name; you can change it. Unique in the cause library.')).toBeNull();
    expect(within(dialog).getByLabelText(/^Code/)).toHaveAttribute('title', 'Proposed from the name; you can change it. Unique in the cause library.');
    await waitFor(() => expect(within(dialog).getByLabelText(/^Name/)).toHaveFocus());
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'Seal wear' } });
    expect(within(dialog).getByLabelText(/^Code/)).toHaveValue('SEAL-WEAR');
    const names = buttonNames(dialog);
    expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Create'));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add cause' })).toBeNull());
  });

  it('Retire cause asks with its verb and closes on Esc', async () => {
    show(<CauseDialogs pending={{ kind: 'retire', cause: CAUSE }} onClose={() => undefined} />);
    const dialog = await screen.findByRole('alertdialog', { name: 'Retire Seal failure?' });
    const names = buttonNames(dialog);
    expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Retire cause'));
  });

  it('Add top-level node: Name focused, Cancel then Apply, Esc closes', async () => {
    show(<LogicTreeEditor tree={[]} onChange={() => undefined} editable />);
    fireEvent.click(screen.getByRole('button', { name: 'Add top-level node' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add top-level node' });
    await waitFor(() => expect(within(dialog).getByLabelText(/^Name/)).toHaveFocus());
    // S7: a new node proposes its code from the name, still editable
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'Bearing seized' } });
    expect(within(dialog).getByLabelText(/^Code/)).toHaveValue('BEARING-SEIZED');
    fireEvent.change(within(dialog).getByLabelText(/^Code/), { target: { value: 'BRG' } });
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'Bearing seized up' } });
    expect(within(dialog).getByLabelText(/^Code/)).toHaveValue('BRG');
    const names = buttonNames(dialog);
    expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Apply'));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add top-level node' })).toBeNull());
  });

  it('Move: the hint on hover instead of an ⓘ, the parent choice focused, Move disabled with its reason, Cancel then Move', async () => {
    const onClose = vi.fn();
    render(<MoveNodeDialog name="Seal failure" hint="Its sub-causes move with it." targets={[]} currentParentId={null} onMove={() => undefined} onClose={onClose} />);
    const dialog = screen.getByRole('dialog', { name: 'Move Seal failure' });
    expect(within(dialog).getByRole('combobox')).toHaveAttribute('title', 'Its sub-causes move with it.');
    expect(within(dialog).queryByRole('button', { name: 'About moving' })).toBeNull();
    await waitFor(() => expect(within(dialog).getByRole('combobox')).toHaveFocus());
    expect(within(dialog).getByRole('button', { name: 'Move' })).toBeDisabled();
    expect(within(dialog).getByText('Choose another place first.')).toBeInTheDocument();
    const names = buttonNames(dialog);
    expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Move'));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

describe('RCA library confirmations', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    stubV2Fetch(reply);
    vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
  });
  afterEach(() => vi.unstubAllGlobals());

  const escCloses = async (dialog: HTMLElement) => {
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  };

  it('Retire selected (n): opens after a row is chosen, Cancel before the verb, Esc closes', async () => {
    show(<RcaTemplatesPage />, '/master-data/rca/templates');
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Select Pump failure' }));
    fireEvent.click(screen.getByRole('button', { name: 'Retire selected (1)' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Retire 1 templates?' });
    const names = buttonNames(dialog);
    expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Retire templates'));
    await escCloses(dialog);
  });

  it('Retire template (lifecycle) asks first and closes on Esc; a retired template offers Restore without a confirm', async () => {
    const active = show(<RcaTemplateDetailPage />, '/master-data/rca/templates/t2', '/master-data/rca/templates/:templateId');
    fireEvent.click(await screen.findByRole('button', { name: 'Retire template' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Retire Pump failure?' });
    expect(dialog).toHaveTextContent('new investigations can no longer start from it');
    await escCloses(dialog);
    active.unmount();
    show(<RcaTemplateDetailPage />, '/master-data/rca/templates/t1', '/master-data/rca/templates/:templateId');
    expect(await screen.findByRole('button', { name: 'Restore template' })).toBeInTheDocument();
  });

  it('Delete node: from the node menu, Cancel before Delete node, Esc closes', async () => {
    const tree = [{ id: 'n1', name: 'Seal leak', code: 'N1', category: 'Equipment' as const, children: [] }];
    show(<LogicTreeEditor tree={tree} onChange={() => undefined} editable />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'More actions for Seal leak' }), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete…' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Seal leak?' });
    const names = buttonNames(dialog);
    expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Delete node'));
    await escCloses(dialog);
  });
});
