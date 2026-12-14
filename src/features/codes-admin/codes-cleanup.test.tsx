import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { CodeDetailView } from '@/api/v2/types/codes-admin';
import type { RuleView } from '@/api/v2/types/rules';
import { actAs } from '@/test/acting-user';
import { jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { CodesAdminPage } = await import('./codes-admin-page');
const { RuleNewPage } = await import('./rules/rule-new-page');
const { CodeMappingsTab } = await import('./codes/code-mappings-tab');
const { RuleActivateAction } = await import('./rules/rule-actions');
const { RuleRollbackAction } = await import('./rules/rule-rollback-action');
const { CodeDetailsCard } = await import('./codes/code-details-card');

const show = (node: JSX.Element, path = '/master-data/codes-rules') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={node} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const MECH: CodeDetailView = {
  id: 'r1', library: 'reason', code: 'MECH', name: 'Mechanical', description: null, parentId: null, path: 'r1', level: 0, version: 1, rowVersion: 1,
  effectiveFrom: null, effectiveTo: null, active: true, defaults: { oeeComponent: null, scheduleClass: 'planned', impactCodeId: null },
};

const RULE: RuleView = {
  id: 'rule-1',
  kind: 'coding_default',
  name: 'Long stops are unplanned',
  description: null,
  priority: 10,
  state: 'active',
  activeVersion: 2,
  activeDefinition: null,
  draft: { definition: { when: { all: [] }, then: [] }, authorId: 'someone-else', updatedAt: null },
  appliedBy: 'server',
  rowVersion: 3,
  createdAt: '2026-10-01T00:00:00Z',
  createdBy: 'someone-else',
  retiredAt: null,
};

/** The dialog's buttons in DOM order (the footer reads Cancel, then the primary action on the right). */
const buttonNames = (dialog: HTMLElement) => within(dialog).getAllByRole('button').map((button) => button.textContent?.trim());

/** The mapping preview the open "Effect" card reads, and the rule schema of New rule (page 50 rulings 21, 30). */
const PREVIEW = { codeId: 'reason-1', from: '2026-10-15T00:00:00Z', to: '2026-11-14T00:00:00Z', proposed: {}, events: 0, current: { scheduleClass: {}, oeeComponent: {} }, wouldDiffer: { scheduleClass: 0, oeeComponent: 0 } };
const SCHEMA = {
  grammarVersion: 1,
  schemaId: 'x',
  limits: { maxConditions: 20, maxDepth: 2, maxActions: 10, maxListValues: 50, maxGlobLength: 100, stepBudget: 10000 },
  operators: [{ op: 'eq', label: 'equals', value: 'single' }],
  fields: [{ name: 'physicalType', label: 'Physical type', type: 'enum', values: ['downtime'], operators: ['eq'] }],
  kinds: [{ kind: 'coding_default', label: 'Coding default', sets: [{ field: 'scheduleClass', label: 'Schedule class', values: ['unplanned'] }], flags: false, appliedBy: 'v2 create' }],
};
const answer = (call: V2Call) => {
  if (call.url.pathname.endsWith('/mapping-preview')) return jsonResponse(200, PREVIEW);
  if (call.url.pathname.endsWith('/rules/schema')) return jsonResponse(200, SCHEMA);
  return undefined;
};

// Configuration cleanup (24 Oct 2026) → page 50 (owner D24): framed cards with one help each, the band, no header buttons
describe('Codes & rules cleanup', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    stubV2Fetch(answer);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('the codes page has no description or timezone line; the library card has no help, "New code" at the right end of its head', async () => {
    show(<CodesAdminPage />);
    expect(screen.queryByText(/Every change is kept as a version/)).toBeNull();
    expect(screen.queryByText(/Times in/)).toBeNull();
    expect(screen.queryByText(/Root causes for investigations/)).toBeNull();
    const card = await screen.findByTestId('code-library-card');
    expect(within(card).getByRole('heading', { level: 2, name: 'Reason codes' })).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(within(card).getByTestId('code-new')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).queryByTestId('code-new')).toBeNull();
  });

  it('the code filters are a band: the library unlabelled, the search, Show retired', () => {
    show(<CodesAdminPage />);
    const filters = screen.getByTestId('code-library-filters');
    expect(within(filters).getByRole('combobox', { name: 'Library' })).toHaveClass('h-7');
    expect(within(filters).queryByText('Search')).toBeNull();
    expect(within(filters).getByRole('searchbox', { name: 'Search codes' })).toHaveClass('h-7');
    expect(within(filters).getByLabelText('Show retired')).toBeInTheDocument();
  });

  it('the Rules tab is the "Rules" card, no help, the activation rule in its own empty message', async () => {
    show(<CodesAdminPage />, '/master-data/codes-rules?tab=rules');
    const card = screen.getByTestId('rules-card');
    expect(within(card).getByRole('heading', { level: 2, name: 'Rules' })).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(await within(card).findByText('Draft a rule with New rule; it applies after a second person activates it.')).toBeInTheDocument();
    expect(screen.queryByText(/Rules become active only when/)).toBeNull();
    expect(screen.getByRole('combobox', { name: 'State' })).toHaveClass('h-7');
    expect(screen.getByRole('combobox', { name: 'Kind' })).toHaveClass('h-7');
  });

  it('New rule keeps no description paragraph and no ⓘ: a step form Rule → Conditions → Actions → Review', async () => {
    show(<RuleNewPage />, '/master-data/codes-rules/rules/new');
    expect(screen.queryByText(/A new rule is saved as a draft/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'About new rules' })).toBeNull();
    const steps = await screen.findByTestId('step-indicator');
    expect(steps).toHaveTextContent(/Rule.*Conditions.*Actions.*Review/);
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
  });
});

describe('Codes & rules dialogs', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    stubV2Fetch(answer);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('New code: the warning as one "!" (no ⓘ), the Name field focused (the gateway code follows it), Cancel then Next, 40 px, Esc closes', async () => {
    show(<CodesAdminPage />);
    fireEvent.click(screen.getByTestId('code-new'));
    const dialog = await screen.findByTestId('code-create-dialog');
    expect(within(dialog).getByRole('heading', { name: 'New reason code' })).toBeInTheDocument();
    expect(within(dialog).getAllByTestId('warn-glyph')).toHaveLength(1);
    expect(within(dialog).getByLabelText('Codes are live as soon as they are created. Every later change is a new version.')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'About new codes' })).toBeNull();
    await waitFor(() => expect(within(dialog).getByRole('combobox', { name: 'Parent' })).toHaveAttribute('placeholder', 'Top level'));
    await waitFor(() => expect(within(dialog).getByLabelText(/^Name/)).toHaveFocus());
    const names = buttonNames(dialog);
    expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Next'));
    expect(within(dialog).getByRole('button', { name: 'Next' })).toHaveClass('h-8');
    expect(within(dialog).getByLabelText(/^Gateway code/)).toHaveClass('h-8');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('code-create-dialog')).toBeNull());
  });

  it('Add default mapping: no ⓘ (the sentence is in the card help), Mapping focused, 40 px, Cancel then Save as next version', async () => {
    show(<CodeMappingsTab reasonId="reason-1" active />);
    expect(screen.getByRole('heading', { level: 2, name: 'Default mappings' })).toBeInTheDocument();
    expect(screen.queryByText(/Each save is the next version/)).toBeNull();
    fireEvent.click(screen.getByTestId('mapping-new'));
    const dialog = await screen.findByTestId('mapping-dialog');
    expect(within(dialog).queryByRole('button', { name: 'About default mappings' })).toBeNull();
    expect(within(dialog).getByLabelText('Mapping')).toHaveClass('h-8');
    expect(within(dialog).queryByText('Saved as the next version of this mapping.')).toBeNull();
    await waitFor(() => expect(within(dialog).getByLabelText('Mapping')).toHaveFocus());
    const names = buttonNames(dialog);
    expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Save as next version'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByTestId('mapping-dialog')).toBeNull());
  });

  it('Activate draft and Restore version confirmations open with their verb and an optional "Why", and close on Esc', async () => {
    actAs('Manager', 'u2');
    show(
      <>
        <RuleActivateAction rule={RULE} currentUserId="u2" />
        <RuleRollbackAction rule={RULE} version={1} />
      </>,
    );
    fireEvent.click(screen.getByTestId('rule-activate'));
    const activation = await screen.findByRole('alertdialog');
    expect(within(activation).getByRole('button', { name: 'Activate rule' })).toBeInTheDocument();
    expect(within(activation).getByLabelText('Why (optional)')).toBeInTheDocument();
    fireEvent.keyDown(activation, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    fireEvent.click(screen.getByTestId('rule-rollback'));
    const rollback = await screen.findByRole('alertdialog', { name: 'Restore version 1?' });
    const names = buttonNames(rollback);
    expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Restore version'));
  });
});

describe('Code details for readers', () => {
  beforeEach(() => stubV2Fetch(() => undefined));
  afterEach(() => vi.unstubAllGlobals());

  it('a viewer reads the code as text, not as disabled inputs, and gets no Move control', () => {
    actAs('viewer');
    show(<CodeDetailsCard library="reason-codes" code={MECH} editing={false} onDone={vi.fn()} />);
    const facts = screen.getByTestId('code-facts');
    expect(within(facts).getByText('Mechanical')).toBeInTheDocument();
    expect(within(facts).getByText('Schedule class')).toBeInTheDocument();
    expect(within(facts).getByText('Top level')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByTestId('code-save')).toBeNull();
    expect(screen.queryByTestId('code-move')).toBeNull();
  });

  it('a writer in edit mode gets the editor: Cancel then "Save as version 2" at the foot, Retire a page action', () => {
    actAs('SuperAdmin');
    show(<CodeDetailsCard library="reason-codes" code={MECH} editing onDone={vi.fn()} />);
    expect(screen.getByLabelText('Name')).toHaveValue('Mechanical');
    const cancel = screen.getByTestId('code-cancel');
    expect(cancel.compareDocumentPosition(screen.getByTestId('code-save')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('code-save')).toHaveTextContent('Save as version 2');
    expect(within(screen.getByTestId('code-editor-foot')).queryByTestId('code-retire')).toBeNull();
  });
});
