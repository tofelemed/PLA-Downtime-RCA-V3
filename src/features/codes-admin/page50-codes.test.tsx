import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { CodeDetailView } from '@/api/v2/types/codes-admin';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { CodesAdminPage } = await import('./codes-admin-page');

function Where() {
  const location = useLocation();
  return <output data-testid="where">{`${location.pathname}${location.search}`}</output>;
}

const show = (path = '/master-data/codes-rules') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="*"
            element={
              <>
                <CodesAdminPage />
                <Where />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const code = (id: string, value: string, name: string, extra: Partial<CodeDetailView> = {}): CodeDetailView => ({
  id, library: 'impact', code: value, name, description: null, parentId: null, path: id, level: 0, version: 1, rowVersion: 1,
  effectiveFrom: null, effectiveTo: null, active: true, category: null, costPerHour: '120.0000', ...extra,
});

const IMPACTS = [code('i1', 'IC001', 'Equipment failure'), code('i2', 'IC009', 'Old impact', { active: false })];

let reply: (call: V2Call) => Response | undefined;

const setWidth = (wide: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('min-width: 640px') ? wide : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, onchange: null, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false }));

const visibleLabel = (text: string) => screen.queryAllByText(text, { selector: 'label' }).filter((label) => !label.classList.contains('sr-only'));

// Page 50 (owner D24): Codes & rules — header, tab row, band, library card, flat table, empty words, phone, foot strip
describe('page 50 · Code libraries', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    setWidth(true);
    reply = () => undefined;
    stubV2Fetch((call) => reply(call));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the eyebrow "Configuration" above the tab title, no breadcrumb and no header button', () => {
    show();
    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('Configuration')).toBeInTheDocument();
    expect(within(banner).getByRole('heading', { level: 1, name: 'Code libraries' })).toBeInTheDocument();
    expect(within(banner).queryByRole('navigation', { name: /breadcrumb/i })).toBeNull();
    expect(within(banner).queryByTestId('code-new')).toBeNull();
  });

  // owner D27, UI review 50.2: the title follows the tab; the browser tab and the refusal read it too
  it('header: the h1 follows ?tab=, and so do the browser tab and the refusal', () => {
    const { unmount } = show('/master-data/codes-rules?tab=rules');
    expect(within(screen.getByRole('banner')).getByRole('heading', { level: 1, name: 'Rules' })).toBeInTheDocument();
    expect(document.title).toContain('Rules');
    expect(screen.queryByRole('heading', { level: 1, name: 'Codes & rules' })).toBeNull();
    unmount();
    show('/master-data/codes-rules?tab=codes');
    expect(within(screen.getByRole('banner')).getByRole('heading', { level: 1, name: 'Code libraries' })).toBeInTheDocument();
    expect(document.title).toContain('Code libraries');
    cleanup();
    actAs('');
    show('/master-data/codes-rules?tab=rules');
    expect(screen.getByText('Your roles in this plant do not include Rules.')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByRole('heading', { level: 1, name: 'Rules' })).toBeInTheDocument();
  });

  it('tab row: Code libraries, Rules and Failure dictionary, the current one marked; a manager approver sees the dictionary tab (Ask 50.1)', () => {
    actAs('manager_approver');
    show();
    const tabs = screen.getByRole('navigation', { name: 'Pages of this setup area' });
    expect(within(tabs).getByRole('link', { name: 'Code libraries' })).toHaveAttribute('aria-current', 'page');
    expect(within(tabs).getByRole('link', { name: 'Rules' })).toBeInTheDocument();
    expect(within(tabs).getByRole('link', { name: 'Failure dictionary' })).toBeInTheDocument();
  });

  it('band: a group "Code library" before the card, the library unlabelled and named by its options, the search and the switch', () => {
    show();
    const band = screen.getByRole('group', { name: 'Code library' });
    const card = screen.getByTestId('code-library-card');
    expect(band.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(band).getByRole('combobox', { name: 'Library' })).toHaveDisplayValue('Reason codes');
    expect(visibleLabel('Library')).toHaveLength(0);
    expect(within(band).getByRole('searchbox', { name: 'Search codes' })).toBeInTheDocument();
    expect(within(band).getByRole('switch', { name: 'Show retired' })).toBeInTheDocument();
    fireEvent.change(within(band).getByRole('combobox', { name: 'Library' }), { target: { value: 'impact-codes' } });
    expect(screen.getByTestId('where')).toHaveTextContent('library=impact-codes');
  });

  it('card: the library as its heading, one help with the root-cause sentence and the precedence, "New code" in its head for writers only', async () => {
    show();
    const card = screen.getByTestId('code-library-card');
    expect(within(card).getByRole('heading', { level: 2, name: 'Reason codes' })).toBeInTheDocument();
    expect(within(card).getByTestId('code-new')).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'About this card: Reason codes' }));
    const help = await screen.findByRole('dialog');
    expect(within(help).getByText(/Root causes for investigations are kept in/)).toBeInTheDocument();
    expect(within(help).getByText(/a default mapping in force/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'About Reason codes' })).toBeNull();
  });

  // UI review 50.5: a deep sub-code's long name may truncate; the link carries the full code and name
  it('tree: each code-select carries the full code and name as its title', async () => {
    reply = (call) => (call.url.searchParams.get('rootsOnly') === 'true' ? jsonResponse(200, listPage([code('r1', 'ELEC-TRIP', 'Electrical trip')])) : undefined);
    show();
    const link = await screen.findByTestId('code-select');
    expect(link).toHaveAttribute('title', 'ELEC-TRIP Electrical trip');
    expect(link).toHaveTextContent('ELEC-TRIP Electrical trip');
  });

  it.each(['reliability_engineer', 'production_accountant', 'operator'])('%s gets no "New code"', (role) => {
    actAs(role);
    show();
    expect(screen.queryByTestId('code-new')).toBeNull();
  });

  it('flat table: no Status column while retired codes are hidden; with "Show retired" the neutral "Retired"; no cost for an operator', async () => {
    reply = (call) => (call.url.pathname.endsWith('/impact-codes') ? jsonResponse(200, listPage(call.url.searchParams.get('includeRetired') === 'true' ? IMPACTS : IMPACTS.slice(0, 1))) : undefined);
    const first = show('/master-data/codes-rules?library=impact-codes');
    const table = await screen.findByRole('table', { name: 'Impact codes' });
    await within(table).findByText('IC001');
    expect(within(table).queryByRole('columnheader', { name: 'Status' })).toBeNull();
    expect(within(table).getByRole('columnheader', { name: 'Cost per hour' })).toBeInTheDocument();
    first.unmount();
    show('/master-data/codes-rules?library=impact-codes&show=all');
    const all = await screen.findByRole('table', { name: 'Impact codes' });
    await within(all).findByText('IC009');
    expect(within(all).getByRole('columnheader', { name: 'Status' })).toBeInTheDocument();
    expect(within(all).getByText('Retired').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
  });

  it('flat table for an operator: no Cost per hour column', async () => {
    actAs('operator');
    reply = (call) => (call.url.pathname.endsWith('/impact-codes') ? jsonResponse(200, listPage(IMPACTS.slice(0, 1))) : undefined);
    show('/master-data/codes-rules?library=impact-codes');
    const table = await screen.findByRole('table', { name: 'Impact codes' });
    await within(table).findByText('IC001');
    expect(within(table).queryByRole('columnheader', { name: 'Cost per hour' })).toBeNull();
  });

  it('empty words follow the reader; a failed list shows the error and Retry, never the empty words', async () => {
    show('/master-data/codes-rules?library=impact-codes');
    expect(await screen.findByText('Create the first code of this library.')).toBeInTheDocument();
    vi.unstubAllGlobals();
    setWidth(true);
    stubV2Fetch(() => undefined);
    actAs('production_accountant');
    const reader = show('/master-data/codes-rules?library=oee-codes');
    expect(await screen.findByText('No codes in this library yet.')).toBeInTheDocument();
    reader.unmount();
    stubV2Fetch((call) => (call.url.pathname.endsWith('/oee-codes') ? jsonResponse(500, errorBody('INTERNAL', 'Boom')) : undefined));
    show('/master-data/codes-rules?library=oee-codes');
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.queryByText('No codes in this library yet.')).toBeNull();
  });

  it('phone: the band folds into one button reading the library; the flat table has one column', async () => {
    setWidth(false);
    reply = (call) => (call.url.pathname.endsWith('/impact-codes') ? jsonResponse(200, listPage(IMPACTS.slice(0, 1))) : undefined);
    show('/master-data/codes-rules?library=impact-codes');
    expect(screen.getByTestId('band-summary')).toHaveTextContent('Impact codes');
    const table = await screen.findByRole('table', { name: 'Impact codes' });
    await within(table).findByText('IC001');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
  });

  it('foot strip: "Next: Rules →" on Code libraries; "Next: Failure dictionary →" on Rules for its readers only', async () => {
    const first = show();
    expect(within(screen.getByTestId('codes-foot')).getByRole('link', { name: /Next: Rules/ })).toHaveAttribute('href', '/master-data/codes-rules?tab=rules');
    first.unmount();
    const rules = show('/master-data/codes-rules?tab=rules');
    expect(within(screen.getByTestId('codes-foot')).getByRole('link', { name: /Next: Failure dictionary/ })).toHaveAttribute('href', '/master-data/failure-dictionary');
    rules.unmount();
    actAs('operator');
    show('/master-data/codes-rules?tab=rules');
    await waitFor(() => expect(screen.queryByTestId('codes-foot')).toBeNull());
  });
});
