import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { RuleView } from '@/api/v2/types/rules';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { RULE_KIND_EFFECT } from './model/rules-help';
import { ruleListEmpty } from './model/rule-filters';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { CodesAdminPage } = await import('./codes-admin-page');

const show = (path = '/master-data/codes-rules?tab=rules') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={<CodesAdminPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const rule = (id: string, extra: Partial<RuleView>): RuleView => ({
  id, kind: 'coding_default', name: id, description: null, priority: 10, state: 'active', activeVersion: 1, activeDefinition: null, draft: null,
  appliedBy: 'event coding', rowVersion: 1, createdAt: '2026-10-01T00:00:00Z', createdBy: null, retiredAt: null, ...extra,
});

const RULES = [
  rule('Short stops are performance', { activeVersion: 2 }),
  rule('Trips recommend an RCA', { kind: 'rca_trigger_hint', draft: { definition: { when: { all: [] }, then: [] }, authorId: 'author-1', updatedAt: '2026-11-12T06:10:00Z' } }),
  rule('Flag missing comments', { kind: 'rca_trigger_hint', state: 'draft', activeVersion: null, draft: { definition: { when: { all: [] }, then: [] }, authorId: 'author-1', updatedAt: null } }),
];

let reply: (call: V2Call) => Response | undefined;

const setWidth = (wide: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('min-width: 640px') ? wide : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, onchange: null, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false }));

// Page 50 (owner D24): the Rules tab — band, the "Rule list" card, one name per kind (P6 removed the unapplied kinds)
describe('page 50 · Rules', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    setWidth(true);
    reply = (call) => (call.url.pathname.endsWith('/rules') ? jsonResponse(200, listPage(RULES)) : undefined);
    stubV2Fetch((call) => reply(call));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('band: "State" and "Kind" unlabelled, reading "All states" and "All kinds"', () => {
    show();
    const band = screen.getByRole('group', { name: 'Rules' });
    expect(within(band).getByRole('combobox', { name: 'State' })).toHaveDisplayValue('All states');
    expect(within(band).getByRole('combobox', { name: 'Kind' })).toHaveDisplayValue('All kinds');
    expect(within(band).getByRole('combobox', { name: 'Kind' }).querySelectorAll('option')).toHaveLength(3);
    expect(within(band).getAllByRole('option').map((option) => option.textContent)).toEqual(expect.arrayContaining(['All kinds', 'Coding default', 'RCA trigger hint']));
    expect(within(band).queryByRole('option', { name: 'Validation flag' })).toBeNull();
    expect(within(band).queryByRole('option', { name: 'Status label (display)' })).toBeNull();
  });

  it('card: "Rule list" with one help; "New rule" for rule authors only', () => {
    show();
    const card = screen.getByTestId('rules-card');
    expect(within(card).getByRole('heading', { level: 2, name: 'Rule list' })).toBeInTheDocument();
    expect(within(card).getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    expect(within(card).getByTestId('rule-new')).toBeInTheDocument();
  });

  it.each(['manager_approver', 'master_data_admin'])('%s gets "New rule"', (role) => {
    actAs(role);
    show();
    expect(within(screen.getByTestId('rules-card')).getByTestId('rule-new')).toBeInTheDocument();
  });

  it.each(['reliability_engineer', 'production_accountant'])('%s gets no "New rule"', (role) => {
    actAs(role);
    show();
    expect(screen.queryByTestId('rule-new')).toBeNull();
  });

  it('columns: Name · Kind · State · In force · Priority; "Draft waiting" a badge in State; "Not activated"; no "Not applied yet"', async () => {
    show();
    const table = await screen.findByRole('table', { name: 'Rules' });
    await within(table).findByText('Trips recommend an RCA');
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Name', 'Kind', 'State', 'In force', 'Priority']);
    const waiting = within(table).getByText('Trips recommend an RCA').closest('tr') as HTMLElement;
    expect(within(waiting).getByTestId('rule-state')).toHaveAttribute('data-tone', 'info');
    expect(within(waiting).getByTestId('draft-waiting')).toHaveAttribute('data-tone', 'info');
    expect(within(waiting).getByText('RCA trigger hint')).toBeInTheDocument();
    const never = within(table).getByText('Flag missing comments').closest('tr') as HTMLElement;
    expect(within(never).getByText('Not activated')).toBeInTheDocument();
    expect(within(never).getByText('RCA trigger hint')).toBeInTheDocument();
    expect(within(table).queryByTestId('not-applied')).toBeNull();
    expect(within(never).queryByTestId('draft-waiting')).toBeNull();
  });

  it('phone: one stacked column keeps the name, kind, state, version and priority', async () => {
    setWidth(false);
    show();
    const table = await screen.findByRole('table', { name: 'Rules' });
    await within(table).findByText('Short stops are performance');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    const row = within(table).getByText('Short stops are performance').closest('tr') as HTMLElement;
    expect(row).toHaveTextContent('Coding default');
    expect(row).toHaveTextContent('Version 2');
    expect(row).toHaveTextContent('Priority 10');
  });
});

describe('page 50 · rule list words', () => {
  it('empty words by author, reader and filter, never the same title and text', () => {
    const cases = [ruleListEmpty({ filtered: false, author: true }), ruleListEmpty({ filtered: false, author: false }), ruleListEmpty({ filtered: true, author: true })];
    expect(cases.map((words) => words.text)).toEqual([
      'Draft a rule with New rule; it applies after a second person activates it.',
      'No rules in this plant yet.',
      'No rule matches these filters.',
    ]);
    for (const words of cases) expect(words.title).not.toBe(words.text);
  });

  it('no kind says "Not applied yet": the kinds nothing applied were removed (P6, C07)', () => {
    const notApplied = Object.entries(RULE_KIND_EFFECT).filter(([, text]) => text.includes('Not applied yet')).map(([kind]) => kind);
    expect(notApplied).toEqual([]);
  });
});
