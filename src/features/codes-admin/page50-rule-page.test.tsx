import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { RuleSimulationView, RulesSchemaView, RuleVersionView, RuleView } from '@/api/v2/types/rules';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { definitionTitle } from './model/rule-title';
import { definitionSentences } from './model/rule-describe';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/labels/use-user-names', () => ({
  useUserNames: () => ({ nameOf: (id: string | null) => ({ 'author-1': 'Bahram', reza: 'Reza' })[id ?? ''] ?? 'Former user' }),
}));

const { RulePage } = await import('./rules/rule-page');

const show = (path = '/master-data/codes-rules/rules/rule-1') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/master-data/codes-rules/rules/:ruleId" element={<RulePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const SCHEMA: RulesSchemaView = {
  grammarVersion: 1,
  schemaId: 'x',
  limits: { maxConditions: 20, maxDepth: 2, maxActions: 10, maxListValues: 50, maxGlobLength: 100, stepBudget: 10000 },
  operators: [{ op: 'eq', label: 'is', value: 'single' }],
  fields: [
    { name: 'physicalType', label: 'Kind', type: 'enum', values: ['downtime'], operators: ['eq'] },
    { name: 'assetId', label: 'Asset', type: 'reference', references: 'asset', operators: ['eq'] },
  ],
  kinds: [{ kind: 'rca_trigger_hint', label: 'RCA trigger hint', sets: [], flags: true, appliedBy: 'rca triggers' }],
};

const DEFINITION = { when: { all: [{ field: 'physicalType', op: 'eq' as const, value: 'downtime' }] }, then: [{ flag: 'rca_recommended' }] };

const RULE: RuleView = {
  id: 'rule-1', kind: 'rca_trigger_hint', name: 'Trips recommend an RCA', description: null, priority: 5, state: 'active', activeVersion: 2,
  activeDefinition: DEFINITION, draft: { definition: DEFINITION, authorId: 'author-1', updatedAt: '2026-11-12T06:10:00Z' },
  appliedBy: 'rca triggers', rowVersion: 4, createdAt: '2026-10-01T00:00:00Z', createdBy: 'author-1', retiredAt: null,
};

const VERSIONS: RuleVersionView[] = [
  { version: 2, definition: DEFINITION, origin: 'activation', restoredVersion: null, authoredBy: 'author-1', approvedBy: 'reza', effectiveFrom: '2026-10-18T16:18:00Z', reason: null, current: true },
  { version: 1, definition: DEFINITION, origin: 'activation', restoredVersion: null, authoredBy: 'author-1', approvedBy: 'reza', effectiveFrom: '2026-10-10T08:00:00Z', reason: 'First cut', current: false },
];

const SIMULATION: RuleSimulationView = {
  id: 'sim-1', ruleId: 'rule-1', version: null, scope: { from: '2026-11-07T00:00:00Z', to: '2026-11-14T00:00:00Z', unitIds: [] }, evaluated: 3, matched: 1, changed: 1,
  truncated: false, budgetExceeded: 0, fields: {}, flags: { rca_recommended: 1 }, samples: [{ eventId: 'ev-9', startTime: '2026-11-10T06:00:00Z', changes: [], flags: ['rca_recommended'] }],
} as unknown as RuleSimulationView;

let reply: (call: V2Call) => Response | undefined;
let calls: V2Call[];

function answer(rule: RuleView) {
  return (call: V2Call): Response | undefined => {
    const path = call.url.pathname;
    if (path.endsWith('/rules/schema')) return jsonResponse(200, SCHEMA);
    if (path.endsWith('/rules/rule-1/versions')) return jsonResponse(200, VERSIONS);
    if (path.endsWith('/rules/rule-1/simulate')) return jsonResponse(200, SIMULATION);
    if (path.endsWith('/rules/rule-1') && call.method === 'GET') return jsonResponse(200, rule);
    if (path.endsWith('/activate') || path.endsWith('/rollback') || path.endsWith('/retire')) return jsonResponse(200, rule);
    if (path.endsWith('/rules/validate')) return jsonResponse(200, { valid: true, conditionCount: 1, fieldErrors: [] });
    return undefined;
  };
}

// Page 50 (owner D24; owner 14 Dec 2026): the rule page — header, facts, the definition read first, Activate with "Why", Restore, versions
describe('page 50 · rule page', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    reply = answer(RULE);
    calls = stubV2Fetch((call) => reply(call));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: "Codes & failures › <rule>" with its state; the facts: kind, version in force and the waiting draft with its author', async () => {
    show();
    const banner = screen.getByRole('banner');
    expect(within(banner).getByTestId('page-parent')).toHaveAttribute('href', '/master-data/codes-rules?tab=rules');
    expect(await within(banner).findByRole('heading', { level: 1, name: 'Trips recommend an RCA' })).toBeInTheDocument();
    expect(within(banner).getByTestId('rule-state')).toHaveTextContent('Active');
    const facts = await screen.findByTestId('rule-facts');
    expect(within(facts).getByText('RCA trigger hint')).toBeInTheDocument();
    expect(within(facts).getByText('Version 2')).toBeInTheDocument();
    expect(within(facts).getByTestId('draft-waiting')).toHaveTextContent(/^Bahram, \d+ Nov \d\d:\d\d$/);
    expect(screen.queryByTestId('rule-band')).toBeNull();
  });

  it('definition title follows what the card shows', () => {
    expect(definitionTitle(RULE)).toBe('Draft (not in force)');
    expect(definitionTitle({ ...RULE, draft: null })).toBe('Version 2 (in force)');
    expect(definitionTitle({ ...RULE, state: 'retired' })).toBe('Retired');
  });

  it('a reader reads the rule as lines, with no picker', async () => {
    actAs('production_accountant');
    show();
    const text = await screen.findByTestId('rule-definition-text');
    expect(within(text).getByText('When all of: Kind is Downtime')).toBeInTheDocument();
    expect(within(text).getByText('Then flag rca_recommended')).toBeInTheDocument();
    expect(screen.queryByTestId('rule-editor')).toBeNull();
  });

  it('activate: top right, the primary; the optional "Why" goes to the server as the reason (Ask 50.3)', async () => {
    actAs('manager_approver', 'u2');
    show();
    const activate = await within(screen.getByRole('banner')).findByTestId('rule-activate');
    fireEvent.click(activate);
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.change(within(dialog).getByLabelText('Why (optional)'), { target: { value: 'Approved after simulation on 7 days' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Activate rule' }));
    await waitFor(() => expect(calls.find((call) => call.url.pathname.endsWith('/activate'))?.body).toEqual({ reason: 'Approved after simulation on 7 days' }));
  });

  it('activate: the draft\'s author sees it disabled with the separation-of-duties reason beside it; a master-data admin sees none', async () => {
    actAs('manager_approver', 'author-1');
    const author = show();
    const button = (await screen.findByTestId('rule-activate')) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByText('You authored this: another approver must approve it (separation of duties).')).toBeInTheDocument();
    author.unmount();
    actAs('master_data_admin', 'u3');
    show();
    await screen.findByTestId('rule-definition');
    expect(screen.queryByTestId('rule-activate')).toBeNull();
  });

  it('retire and edit: "Retire rule…" and "Edit" top right; "Edit" opens the draft as a step form', async () => {
    actAs('manager_approver', 'u2');
    show();
    const banner = screen.getByRole('banner');
    expect(await within(banner).findByTestId('rule-retire')).toHaveTextContent('Retire rule…');
    expect(screen.queryByTestId('rule-editor')).toBeNull();
    fireEvent.click(within(banner).getByTestId('rule-edit'));
    expect(await screen.findByTestId('rule-editor')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
    expect(within(banner).queryByTestId('rule-edit')).toBeNull();
  });

  it('retire: the same optional "Why" as Activate, kept with the rule and sent as the reason (owner D35)', async () => {
    actAs('manager_approver', 'u2');
    show();
    fireEvent.click(await screen.findByTestId('rule-retire'));
    const dialog = await screen.findByRole('alertdialog', { name: 'Retire “Trips recommend an RCA”?' });
    const why = within(dialog).getByLabelText('Why (optional)');
    expect(why).toHaveAttribute('maxLength', '500');
    expect(within(dialog).getByText(/0 of 500 characters · kept with the rule and shown on its approval record/)).toBeInTheDocument();
    fireEvent.change(why, { target: { value: '  Replaced by the coded-cause rule  ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retire rule' }));
    await waitFor(() => expect(calls.find((call) => call.url.pathname.endsWith('/retire'))?.body).toEqual({ reason: 'Replaced by the coded-cause rule' }));
  });

  it('retire: left empty, the "Why" sends no reason', async () => {
    actAs('manager_approver', 'u2');
    show();
    fireEvent.click(await screen.findByTestId('rule-retire'));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.change(within(dialog).getByLabelText('Why (optional)'), { target: { value: '   ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retire rule' }));
    await waitFor(() => expect(calls.find((call) => call.url.pathname.endsWith('/retire'))?.body).toEqual({}));
  });

  it('versions: "Drafted by · Activated by", "Not stated", the short date, "In force"; Restore asks "Why"', async () => {
    actAs('manager_approver', 'u2');
    show('/master-data/codes-rules/rules/rule-1?tab=versions');
    const table = await screen.findByRole('table', { name: 'Versions of Trips recommend an RCA' });
    expect(within(table).getByRole('columnheader', { name: 'Drafted by · Activated by' })).toBeInTheDocument();
    expect(await within(table).findAllByText('Bahram · Reza')).toHaveLength(2);
    expect(within(table).getByText('Not stated')).toBeInTheDocument();
    expect(within(table).getByText(/^18 Oct \d\d:\d\d$/)).toBeInTheDocument();
    expect(within(table).getByTestId('in-force')).toBeInTheDocument();
    // UI review 50.6: Status holds the state only; Restore sits in the unheaded actions column at the row end
    const headers = within(table).getAllByRole('columnheader');
    const statusIndex = headers.findIndex((header) => header.textContent === 'Status');
    expect(headers.at(-1)).toHaveAccessibleName('Actions');
    for (const row of within(table).getAllByRole('row').slice(1)) {
      const cells = within(row).getAllByRole('cell');
      expect(within(cells[statusIndex]).queryByRole('button')).toBeNull();
    }
    expect(within(table).getByText('Earlier version')).toBeInTheDocument();
    const rollback = within(table).getByTestId('rule-rollback');
    expect(rollback.closest('td')).toBe(within(table).getAllByRole('row')[2].querySelector('td:last-child'));
    fireEvent.click(rollback);
    const dialog = await screen.findByRole('alertdialog', { name: 'Restore version 1?' });
    fireEvent.change(within(dialog).getByLabelText('Why (optional)'), { target: { value: 'Version 2 flagged too much' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore version' }));
    await waitFor(() => expect(calls.find((call) => call.url.pathname.endsWith('/rollback'))?.body).toEqual({ toVersion: 1, reason: 'Version 2 flagged too much' }));
  });

  it('simulation: the result card counts as facts, its caveat the one "!", a sample row opens its event', async () => {
    actAs('manager_approver', 'u2');
    show('/master-data/codes-rules/rules/rule-1?tab=simulation');
    fireEvent.click(await screen.findByTestId('sim-run'));
    const sample = await screen.findByTestId('sim-sample');
    expect(screen.getAllByTestId('warn-glyph')).toHaveLength(1);
    expect(screen.getByTestId('sim-result')).toHaveTextContent('Evaluated3');
    expect(sample.closest('tr')?.textContent).toMatch(/Open the event of /);
  });

  it('asset values are picked by name: the asset reference offers "CODE — Name"', async () => {
    reply = (call) => (call.url.pathname.includes('assets') ? jsonResponse(200, listPage([{ id: 'a1', code: 'EXT1-Main', name: 'Main drive and gearbox', status: 'active' }])) : answer(RULE)(call));
    actAs('manager_approver', 'u2');
    show('/master-data/codes-rules/rules/rule-1?edit=1');
    await screen.findByTestId('rule-editor');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.queryByPlaceholderText('record id')).toBeNull();
  });

  it('words: "Checking…" never names the server; one sentence per condition list', async () => {
    expect(definitionSentences(DEFINITION, SCHEMA)).toEqual(['When all of: Kind is downtime', 'Then flag rca_recommended']);
    show();
    await screen.findByTestId('rule-facts');
    expect(document.body.textContent ?? '').not.toMatch(/server/i);
  });
});
