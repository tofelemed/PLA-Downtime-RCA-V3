import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { FailureDictionaryEntryView } from '@/api/v2/types/failure-dictionary';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { FailureDictionaryPage } = await import('./failure-dictionary-page');

const thisYear = new Date().getUTCFullYear();
const entry = (patch: Partial<FailureDictionaryEntryView>): FailureDictionaryEntryView => ({
  id: 'd1', kind: 'maintainable_item', equipmentClass: 'EXTRUDER', code: 'GEARBOX', name: 'Gearbox', description: 'Reduction gear between motor and screw', category: null,
  assetTypes: [], isPending: false, effectiveFrom: `${thisYear}-10-17T09:00:00.000Z`, effectiveTo: null, rowVersion: 1, ...patch,
});
const ENTRIES = [entry({}), entry({ id: 'd2', kind: 'equipment_class', equipmentClass: '', code: 'EXTRUDER', name: 'Extruders', description: null, assetTypes: [] })];

const setWidth = (wide: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('min-width: 640px') ? wide : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, onchange: null, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false }));

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/master-data/failure-dictionary']}>
        <FailureDictionaryPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const reply = (call: V2Call) => (call.url.pathname.endsWith('/failure-dictionary') ? jsonResponse(200, listPage(ENTRIES)) : undefined);

// Page 50 (owner D24) → owner 14 Dec 2026: the failure dictionary under Codes & failures — header with the tabs and
// actions, filters in the card head, rows, the gate of Ask 50.1, phone, entry dialog
describe('page 50 · failure dictionary', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    setWidth(true);
    stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the eyebrow and "Codes & failures", the tabs (Failure dictionary current); New entry and Import in the card head', () => {
    show();
    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('Configuration')).toBeInTheDocument();
    expect(within(banner).getByRole('heading', { level: 1, name: 'Codes & failures' })).toBeInTheDocument();
    const tabs = within(banner).getByRole('navigation', { name: 'Pages of this setup area' });
    expect(within(tabs).getByRole('link', { current: 'page' })).toHaveTextContent('Failure dictionary');
    expect(within(banner).queryByTestId('dictionary-entry-new')).toBeNull();
    const card = screen.getByTestId('dictionary-card');
    expect(within(card).getByTestId('dictionary-entry-new')).toHaveTextContent('New entry');
    expect(within(card).getByTestId('dictionary-import-open')).toHaveTextContent('Import');
  });

  it('card head: the search and "List" / "Equipment class" unlabelled', () => {
    show();
    const filters = within(screen.getByTestId('dictionary-card')).getByTestId('dictionary-filters');
    expect(within(filters).getByRole('searchbox', { name: 'Search code or name' })).toBeInTheDocument();
    expect(within(filters).getByRole('combobox', { name: 'List' })).toHaveDisplayValue('All lists');
    expect(within(filters).getByRole('combobox', { name: 'Equipment class' })).toHaveDisplayValue('Every class');
    expect(within(filters).queryAllByText('List', { selector: 'label:not(.sr-only)' })).toHaveLength(0);
  });

  it('card: "Entries in force" without help; New entry and Import for writers; a reliability engineer reads only', async () => {
    const admin = show();
    const card = screen.getByTestId('dictionary-card');
    expect(within(card).getByRole('heading', { level: 2, name: 'Entries in force' })).toBeInTheDocument();
    expect(within(card).queryAllByRole('button', { name: /^About this card: / })).toHaveLength(0);
    expect(screen.getByTestId('dictionary-entry-new')).toBeInTheDocument();
    expect(screen.getByTestId('dictionary-import-open')).toBeInTheDocument();
    admin.unmount();
    actAs('reliability_engineer');
    show();
    await screen.findByRole('table', { name: 'Failure dictionary entries' });
    expect(screen.queryByTestId('dictionary-entry-new')).toBeNull();
    expect(screen.queryByTestId('dictionary-import-open')).toBeNull();
  });

  it('rows: List · Equipment class · Code · Name · Asset types, the code in mono, the description on hover, "Not applicable", "Not set", Retire named by the entry', async () => {
    show();
    const table = await screen.findByRole('table', { name: 'Failure dictionary entries' });
    const headers = within(table).getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers.slice(0, 5)).toEqual(['List', 'Equipment class', 'Code', 'Name', 'Asset types / category']);
    const gearbox = (await within(table).findByText('GEARBOX')).closest('tr') as HTMLElement;
    expect(within(gearbox).getByText('GEARBOX')).toHaveClass('font-mono');
    expect(within(gearbox).queryByText('Reduction gear between motor and screw')).toBeNull();
    expect(within(gearbox).getByTitle('Reduction gear between motor and screw')).toBeInTheDocument();
    expect(within(gearbox).getByText('Not set')).toBeInTheDocument();
    expect(gearbox.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(within(gearbox).getByRole('button', { name: 'Retire Gearbox' })).toBeInTheDocument();
    const extruder = within(table).getByText('Extruders').closest('tr') as HTMLElement;
    expect(within(extruder).getByText('Not applicable')).toBeInTheDocument();
  });

  it('gate (Ask 50.1): a manager approver opens the page and writes; an accountant gets the refusal under "Configuration"', async () => {
    actAs('manager_approver');
    const manager = show();
    expect(screen.queryByText(/do not include Failure dictionary/)).toBeNull();
    expect(screen.getByTestId('dictionary-entry-new')).toBeInTheDocument();
    manager.unmount();
    actAs('production_accountant');
    show();
    expect(screen.getByText('Your roles in this plant do not include Codes & failures.')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Configuration')).toBeInTheDocument();
  });

  it('phone: one stacked column, no sideways scroll', async () => {
    setWidth(false);
    show();
    const table = await screen.findByRole('table', { name: 'Failure dictionary entries' });
    await within(table).findByText('GEARBOX');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    expect(within(table).getAllByTestId('dictionary-stacked')[0]).toHaveTextContent('Maintainable item');
    // UI review 50.3: without the column heading the phone line names the absent fact
    expect(within(table).getAllByTestId('dictionary-stacked')[0]).toHaveTextContent('EXTRUDER · Asset types not set');
    expect(within(table).queryByText('Not set')).toBeNull();
  });

  it('entry dialog: 40 px, "Add entry" disabled with its reason until the code and name are entered, "Pending (failure not known yet)"', async () => {
    show();
    fireEvent.click(screen.getByTestId('dictionary-entry-new'));
    const dialog = await screen.findByTestId('dictionary-entry-dialog');
    const add = within(dialog).getByRole('button', { name: 'Add entry' });
    expect(add).toBeDisabled();
    expect(within(dialog).getByText('Enter the name and the gateway code first.')).toBeInTheDocument();
    expect(within(dialog).getByText('Pending (failure not known yet)')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Gateway code')).toHaveClass('h-8');
    fireEvent.change(within(dialog).getByLabelText('Gateway code'), { target: { value: 'PU' } });
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Pumps' } });
    expect(add).toBeEnabled();
    expect(within(dialog).queryByText('Enter the name and the gateway code first.')).toBeNull();
  });
});
