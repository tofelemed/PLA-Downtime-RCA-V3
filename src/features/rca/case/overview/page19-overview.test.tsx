import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { retainedDefinitionDrafts } from '../definition/retained-definition-drafts';
import { CLOSED_CASE, DRAFT_CASE, NOW, readinessOf } from '../page19-fixtures';
import { renderWorkspace, stubWorkspace, type Answer } from '../page19-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

/** The closed case as the before shots show it: four evidence items, two done actions frozen at the 720 run-hour policy v1. */
const CLOSED_FULL = { ...CLOSED_CASE, evidence: [1, 2, 3, 4].map((n) => ({ id: `ev${n}`, title: `Evidence ${n}` })) };
const FROZEN = { baseline: { criteria: { policyVersion: 1, minExposureHours: 720 } }, baselinePolicyVersion: 1 };
const CLOSED_ACTIONS = [{ id: 'a1', status: 'done', ...FROZEN }, { id: 'a2', status: 'done', ...FROZEN }];
const REOPEN = [{ to: 'Analysis', gates: ['note', 'independent_approval'] }];
const closedReadiness = (canApprove: boolean) => ({ ...readinessOf(CLOSED_CASE), next: REOPEN, approver: { canApprove, reason: canApprove ? null : 'not independent of the investigation (team lead)' } });

const ANALYSIS_CASE = { ...DRAFT_CASE, id: 'c3', title: 'Screen changer trips', status: 'Analysis', teamLeadId: 'u-farid', teamMemberIds: ['u-leila'], teamCharter: 'Find why the screens blind early.' };
const ANALYSIS_READINESS = {
  ...readinessOf(DRAFT_CASE), rcaId: 'c3', status: 'Analysis',
  next: [{ to: 'Monitoring', gates: ['investigation'] }, { to: 'In Progress', gates: ['note'] }],
  investigation: {
    blockers: [
      { code: 'CONSEQUENCE_CLASS_MISSING', field: 'consequenceClass', message: 'set the consequence class' },
      { code: 'CODED_CAUSE_REQUIRED', field: 'causes', message: 'a coded root cause is required' },
    ],
    advice: [],
  },
};

const REVIEW_CASE = { ...CLOSED_CASE, id: 'c4', status: 'Closure Review', closureApprovedBy: null, closureApprovedAt: null, actualCloseDate: null, closureNote: null };
const REVIEW_READINESS = {
  ...readinessOf(REVIEW_CASE), rcaId: 'c4', next: [{ to: 'Monitoring', gates: ['independent_approval', 'note'] }, { to: 'Closed', gates: ['independent_approval'] }],
  approver: { canApprove: false, reason: 'not independent of the investigation (past investigator)' },
};

function world(readiness: unknown = closedReadiness(false)): readonly [RegExp, Answer][] {
  return [
    [/\/rcas\/c1$/, () => CLOSED_FULL],
    [/\/rcas\/c1\/actions$/, () => CLOSED_ACTIONS],
    [/\/rcas\/c1\/readiness$/, () => readiness],
    [/\/rcas\/c3$/, () => ANALYSIS_CASE],
    [/\/rcas\/c3\/readiness$/, () => ANALYSIS_READINESS],
    [/\/rcas\/c4$/, () => REVIEW_CASE],
    [/\/rcas\/c4\/readiness$/, () => REVIEW_READINESS],
    [/\/rcas\/(c3|c4)\/links$/, () => []],
  ];
}

const card = (title: string) => screen.getByRole('heading', { name: title }).closest('section') as HTMLElement;

/** The bodies of the PATCH requests the page sent. */
const patchBodies = () =>
  vi.mocked(globalThis.fetch).mock.calls
    .filter(([, init]) => init?.method === 'PATCH')
    .map(([, init]) => JSON.parse(String(init?.body)) as Record<string, unknown>);
const workflow = () => screen.findByTestId('workflow-panel');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin');
  retainedDefinitionDrafts.setOwner(null);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  retainedDefinitionDrafts.setOwner(null);
});

describe('page 19 phase B: Progress (ruling 11, Ask 6)', () => {
  it('progress is a guide: a neutral "Guide" badge, count facts per step, the rules only in the help', async () => {
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c1');
    const progress = await screen.findByTestId('case-progress');
    expect(within(card('Progress')).getByText('Guide')).toHaveAttribute('data-tone', 'neutral');
    await waitFor(() => expect(progress).toHaveTextContent('2 actions, 2 done'));
    expect(progress).toHaveTextContent('4 evidence items');
    expect(progress).toHaveTextContent('Root cause written down');
    expect(progress).toHaveTextContent('Statement, charter, 2 team members');
    expect(progress).toHaveTextContent('Approved 18 Oct');
    const rules = ['Problem statement, team charter and at least one team member.', 'Logic tree or an analysis tool, then the root cause.', 'Request closure once the actions are done with evidence and verified; an independent manager approves it.'];
    for (const rule of rules) expect(screen.queryByText(rule)).toBeNull();
    fireEvent.click(within(card('Progress')).getByRole('button', { name: 'About this card: Progress' }));
    const help = await screen.findByRole('dialog', { name: 'About progress' });
    for (const rule of rules) expect(within(help).getByText(rule)).toBeInTheDocument();
    expect(within(help).getByText(/listed in the Workflow card/)).toBeInTheDocument();
  });

  it('the Closed stage is reached: a check, still the current step', async () => {
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c1');
    const stages = within(await screen.findByRole('navigation', { name: 'Investigation stages' })).getAllByRole('listitem');
    const closed = stages[stages.length - 1];
    expect(closed).toHaveAttribute('aria-current', 'step');
    expect(closed).toHaveTextContent('Closed');
    expect(closed.textContent).not.toContain('6');
    expect(closed.querySelector('svg')).not.toBeNull();
    expect(closed).toHaveTextContent('(reached)');
  });
});

describe('page 19 phase B: one help per card, Delete on Definition (rulings 8, 12, 17)', () => {
  it('Progress, Definition, Workflow and Team each have exactly one help button and no ⓘ', async () => {
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c1');
    await workflow();
    for (const title of ['Progress', 'Definition', 'Workflow', 'Team']) {
      expect(within(card(title)).getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    }
    expect(screen.queryAllByRole('button', { name: /^About (?!this card)/ })).toHaveLength(0);
    fireEvent.click(within(card('Team')).getByRole('button', { name: 'About this card: Team' }));
    expect(within(await screen.findByRole('dialog', { name: 'About the team' })).getByText(/fixed until the investigation is reopened/)).toBeInTheDocument();
  });

  it('a writer on the draft deletes from the Definition card head; never on the closed case, never in the band', async () => {
    actAs('reliability_engineer', 'u-farid');
    stubWorkspace({ answers: world() });
    const view = renderWorkspace('/rca/c2');
    await screen.findByTestId('definition-summary');
    const remove = await within(card('Definition')).findByRole('button', { name: 'Delete' });
    expect(within(screen.getByRole('group', { name: 'Investigation' })).queryByRole('button', { name: 'Delete' })).toBeNull();
    fireEvent.click(remove);
    const confirm = await screen.findByRole('alertdialog');
    expect(within(confirm).getByRole('heading', { name: 'Delete this investigation?' })).toBeInTheDocument();
    view.unmount();
    renderWorkspace('/rca/c1');
    await screen.findByTestId('definition-summary');
    expect(within(card('Definition')).queryByRole('button', { name: 'Delete' })).toBeNull();
  });
});

describe('page 19 phase B: the Workflow card by state (rulings 13–15)', () => {
  it('closed: no Status line; the result first in short dates, the frozen verdict badge, the residual risk with its run-hour note', async () => {
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c1');
    const panel = await workflow();
    expect(within(panel).queryByText('Status')).toBeNull();
    expect(within(panel).queryByTestId('workflow-status')).toBeNull();
    const labels = within(panel).getAllByRole('term').map((term) => term.textContent);
    expect(labels.slice(0, 4)).toEqual(['Closure approved by', 'Closure requested by', 'Effectiveness', 'Residual risk']);
    expect(within(panel).getByTestId('workflow-closure-approved')).toHaveTextContent(/^Maryam, 18 Oct 18:11/);
    expect(panel).toHaveTextContent('Farid, 18 Oct 18:11');
    expect(panel).not.toHaveTextContent('·');
    expect(panel.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    const verdict = within(within(panel).getByTestId('workflow-verdict')).getByText('Not enough evidence yet');
    expect(verdict).toHaveAttribute('data-tone', 'warning');
    expect(verdict.querySelector('svg')).not.toBeNull();
    expect(within(panel).getByTestId('workflow-verdict')).toHaveTextContent('(frozen when closure was requested)');
    expect(await within(panel).findByTestId('run-hour-policy-note')).toHaveTextContent('The current policy v2 asks for at least 600 run hours');
    const rules = within(panel).getByTestId('workflow-rules');
    expect(rules).toHaveTextContent('Same-problem events');
    expect(panel.lastElementChild).toBe(rules);
  });

  it('closed, as reza (independent approver): the reason field with its hint, Reopen disabled with the reason beside it, the field not red', async () => {
    actAs('manager_approver', 'u-reza');
    stubWorkspace({ answers: world(closedReadiness(true)) });
    renderWorkspace('/rca/c1');
    const panel = await workflow();
    const reason = within(panel).getByLabelText('Reason (to go back, reject or reopen)');
    expect(reason).toHaveAccessibleDescription('Required for these moves: say why, in a sentence.');
    expect(reason).not.toHaveAttribute('aria-invalid');
    expect(reason.className).not.toContain('destructive');
    const reopen = within(panel).getByRole('button', { name: 'Reopen the investigation' });
    expect(reopen).toBeDisabled();
    expect(reopen).toHaveAccessibleDescription('Write a reason to reopen.');
    expect(within(panel).getByText('Write a reason to reopen.')).toBeVisible();
    fireEvent.change(reason, { target: { value: 'The gearbox tripped again' } });
    expect(reopen).toBeEnabled();
    expect(within(panel).queryByText('Write a reason to reopen.')).toBeNull();
    expect(within(panel).queryByText(/Reopening needs/)).toBeNull();
  });

  it('closed, as farid (team lead): who can reopen, and no move', async () => {
    actAs('reliability_engineer', 'u-farid');
    stubWorkspace({ answers: world(closedReadiness(false)) });
    renderWorkspace('/rca/c1');
    const panel = await workflow();
    expect(within(panel).getByText('Reopening needs an independent manager approver and a reason.')).toBeInTheDocument();
    expect(within(panel).queryByTestId('workflow-moves')).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Reopen the investigation' })).toBeNull();
  });

  it('a reader on the closed case is told who can reopen too', async () => {
    actAs('production_accountant', 'u-sara');
    stubWorkspace({ answers: world(closedReadiness(false)) });
    renderWorkspace('/rca/c1');
    expect(within(await workflow()).getByText('Reopening needs an independent manager approver and a reason.')).toBeInTheDocument();
  });

  it('analysis: the blockers before the move, the move disabled with why, the gate links kept', async () => {
    actAs('reliability_engineer', 'u-farid');
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c3');
    const panel = await workflow();
    const blockers = within(panel).getByTestId('investigation-blockers');
    expect(blockers).toHaveTextContent('Needed to accept the investigation');
    const accept = within(panel).getByTestId('workflow-move-monitoring');
    expect(blockers.compareDocumentPosition(accept) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(accept).toBeDisabled();
    expect(accept).toHaveAccessibleDescription('Clear the blockers above first.');
    expect(within(panel).getByTestId('gate-link-definition')).toHaveAttribute('href', '/rca/c3/definition');
    expect(within(panel).getByTestId('coded-cause-link')).toHaveAttribute('href', '/rca/c3/analysis#causes');
    expect(within(panel).getByTestId('workflow-move-in-progress')).toHaveAccessibleDescription('Write a reason to go back.');
    const terms = within(panel).getAllByRole('term').map((term) => term.textContent);
    expect(terms[0]).toBe('Effectiveness');
    expect(within(panel).getByTestId('workflow-verdict')).toHaveTextContent('Not verified yet');
  });

  it('closure review, reza not independent: the request record first, who decides, no Approve or Reject', async () => {
    actAs('manager_approver', 'u-reza');
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c4');
    const panel = await workflow();
    const terms = within(panel).getAllByRole('term').map((term) => term.textContent);
    expect(terms.slice(0, 3)).toEqual(['Closure requested by', 'Effectiveness', 'Residual risk']);
    expect(within(panel).getByTestId('approver-reason')).toHaveTextContent(/^Waiting for an independent manager approver/);
    expect(within(panel).queryByTestId('workflow-move-closed')).toBeNull();
    expect(within(panel).queryByTestId('workflow-move-monitoring')).toBeNull();
  });

  it('the workflow help names the moves, independence and the frozen verdict', async () => {
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c1');
    await workflow();
    fireEvent.click(within(card('Workflow')).getByRole('button', { name: 'About this card: Workflow' }));
    const help = await screen.findByRole('dialog', { name: 'About the workflow' });
    expect(help).toHaveTextContent('Investigation → monitoring of the actions → closure approval.');
    expect(help).toHaveTextContent(/never the creator, the team lead, a team member, the closure requester or a past investigator/);
    expect(help).toHaveTextContent(/frozen when closure is requested/);
  });
});

describe('page 19 phase B: the definition sub-page (ruling 16, Ask 4)', () => {
  it('the editor in titled parts with the charter and root-cause hints as text; the save bar unchanged', async () => {
    actAs('reliability_engineer', 'u-farid');
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c2/definition');
    const editor = await screen.findByTestId('case-editor');
    expect(within(editor).getAllByRole('group').map((part) => part.querySelector('legend')?.textContent)).toEqual(['Investigation', 'Problem and charter', 'Root cause']);
    expect(within(within(editor).getByRole('group', { name: 'Investigation' })).getByLabelText('Title')).toBeInTheDocument();
    expect(within(within(editor).getByRole('group', { name: 'Problem and charter' })).getByLabelText('Team charter')).toHaveAccessibleDescription(/Mission, scope and goals of the investigation/);
    expect(within(editor).getByLabelText('Root cause')).toHaveAccessibleDescription("A person's finding; automation never sets it. The 5-Why tool can fill it in.");
    expect(screen.getByText('Mission, scope and goals of the investigation, e.g. why pump P-101 keeps tripping and what will stop it.')).toBeVisible();
    expect(screen.queryAllByRole('button', { name: /^About (?!this card)/ })).toHaveLength(0);
    expect(screen.getByRole('link', { name: 'Back to overview' })).toHaveAttribute('href', '/rca/c2');
    expect(screen.getByTestId('save-case')).toHaveTextContent('Save investigation');
    fireEvent.change(within(editor).getByLabelText('Title'), { target: { value: 'Edited' } });
    expect(screen.getByRole('button', { name: 'Discard changes' })).toBeInTheDocument();
    expect(within(card('Investigation definition')).getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
  });

  it('a case with no priority opens the editor with "Not set"; saving another change sends no priority (R-1)', async () => {
    actAs('reliability_engineer', 'u-farid');
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c2/definition');
    const editor = await screen.findByTestId('case-editor');
    expect(within(editor).getByRole('combobox', { name: 'Priority' })).toHaveTextContent('Not set');
    expect(editor).not.toHaveTextContent('Medium');
    fireEvent.change(within(editor).getByLabelText('Problem statement'), { target: { value: 'Pelletiser cutter vibration on 24 and 25 Oct.' } });
    fireEvent.click(screen.getByTestId('save-case'));
    await waitFor(() => expect(patchBodies()).toHaveLength(1));
    const [body] = patchBodies();
    expect(body).toMatchObject({ description: 'Pelletiser cutter vibration on 24 and 25 Oct.', title: DRAFT_CASE.title });
    expect(body).not.toHaveProperty('priority');
  });

  it('picking a priority sends it', async () => {
    Element.prototype.scrollIntoView ??= () => undefined;
    actAs('reliability_engineer', 'u-farid');
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c2/definition');
    const editor = await screen.findByTestId('case-editor');
    fireEvent.keyDown(within(editor).getByRole('combobox', { name: 'Priority' }), { key: 'ArrowDown' });
    expect(await screen.findByRole('option', { name: 'Not set' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'High' }));
    expect(within(editor).getByRole('combobox', { name: 'Priority' })).toHaveTextContent('High');
    fireEvent.click(screen.getByTestId('save-case'));
    await waitFor(() => expect(patchBodies()).toHaveLength(1));
    expect(patchBodies()[0]).toMatchObject({ priority: 'High' });
  });

  it('read view on the closed case in the same parts; a reader of the draft reads the priority as "Not set"', async () => {
    stubWorkspace({ answers: world() });
    const view = renderWorkspace('/rca/c1/definition');
    const read = await screen.findByTestId('case-editor');
    expect(read).toHaveAttribute('data-mode', 'read');
    expect(within(read).queryByRole('textbox')).toBeNull();
    expect(within(read).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Investigation', 'Problem and charter', 'Root cause']);
    expect(read).toHaveTextContent('30 Nov');
    expect(read).not.toHaveTextContent('2026-11-30');
    view.unmount();
    actAs('production_accountant', 'u-sara');
    renderWorkspace('/rca/c2/definition');
    const draft = await screen.findByTestId('case-editor');
    const priority = within(draft).getByText('Priority').closest('div') as HTMLElement;
    expect(priority).toHaveTextContent(/^PriorityNot set$/);
    expect(draft).not.toHaveTextContent('Medium');
  });
});
