import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
  ...readinessOf(REVIEW_CASE), rcaId: 'c4', linkedRecurrences: 2, next: [{ to: 'Monitoring', gates: ['independent_approval', 'note'] }, { to: 'Closed', gates: ['independent_approval'] }],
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

const card = (title: string | RegExp) => screen.getByRole('heading', { name: title }).closest('section') as HTMLElement;
const header = () => screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;

/** The bodies of the PATCH requests the page sent. */
const patchBodies = () =>
  vi.mocked(globalThis.fetch).mock.calls
    .filter(([, init]) => init?.method === 'PATCH')
    .map(([, init]) => JSON.parse(String(init?.body)) as Record<string, unknown>);
const closure = () => screen.findByTestId('closure-facts');
/** The loaded workspace (the loading frame has its own title line, so look up the header after this). */
const loaded = () => screen.findByRole('region', { name: 'Investigation state' }, { timeout: 5000 });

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

describe('owner P03 D7, D8: Overview', () => {
  it('closed: Closure & effectiveness first (the #rca-workflow anchor), Problem beside it, Outcome under; no Next step, no Progress', async () => {
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c1');
    const facts = await closure();
    const layout = screen.getByTestId('overview-layout');
    const titles = within(layout).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    expect(titles).toEqual(['Closure & effectiveness', 'Problem', 'Outcome']);
    expect(card('Closure & effectiveness')).toHaveAttribute('id', 'rca-workflow');
    expect(screen.queryByTestId('next-step-card')).toBeNull();
    expect(screen.queryByTestId('case-progress')).toBeNull();
    const terms = within(facts).getAllByRole('term').map((term) => term.textContent);
    expect(terms).toEqual(['Closure approved by', 'Closure requested by', 'Effectiveness', 'Residual risk', 'Last workflow note']);
    expect(within(facts).getByTestId('workflow-closure-approved')).toHaveTextContent(/^Maryam, 18 Oct 18:11/);
    const verdict = within(within(facts).getByTestId('workflow-verdict')).getByText('Not enough evidence yet');
    expect(verdict).toHaveAttribute('data-tone', 'warning');
    expect(within(facts).getByTestId('verdict-basis')).toHaveTextContent('frozen at the request');
    expect(await within(facts).findByTestId('run-hour-policy-note')).toHaveTextContent('The current policy v2 asks for at least 600 run hours');
    expect(facts.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('closed, as reza (independent approver): Reopen… is the header move and asks its reason in a dialog', async () => {
    actAs('manager_approver', 'u-reza');
    stubWorkspace({ answers: world(closedReadiness(true)) });
    renderWorkspace('/rca/c1');
    await loaded();
    const reopen = await within(header()).findByTestId('workflow-move-analysis');
    expect(reopen).toHaveTextContent('Reopen…');
    expect(reopen).toBeEnabled();
    expect(screen.queryByLabelText('Reason (to go back, reject or reopen)')).toBeNull();
    fireEvent.click(reopen);
    const dialog = await screen.findByTestId('workflow-dialog-analysis');
    const confirm = within(dialog).getByTestId('workflow-confirm-analysis');
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'The gearbox tripped again' } });
    expect(confirm).toBeEnabled();
  });

  it('closed, as farid (team lead): Reopen… disabled, the server reason on hover', async () => {
    actAs('reliability_engineer', 'u-farid');
    stubWorkspace({ answers: world(closedReadiness(false)) });
    renderWorkspace('/rca/c1');
    await loaded();
    const reopen = await within(header()).findByTestId('workflow-move-analysis');
    expect(reopen).toBeDisabled();
    expect(reopen).toHaveAccessibleDescription('An independent manager approver decides: you are not independent of the investigation (team lead).');
  });

  it('a reader gets no move and no Edit problem', async () => {
    actAs('production_accountant', 'u-sara');
    stubWorkspace({ answers: world(closedReadiness(false)) });
    renderWorkspace('/rca/c1');
    await closure();
    expect(screen.queryByTestId('workflow-move-analysis')).toBeNull();
    expect(within(card('Problem')).queryByRole('link', { name: 'Edit problem' })).toBeNull();
  });

  it('analysis: Next step names the move, counts its blockers, links their fixes; the stage line marks Analysis', async () => {
    actAs('reliability_engineer', 'u-farid');
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c3');
    const next = await screen.findByTestId('next-step');
    expect(card(/^Next step/)).toHaveAttribute('id', 'rca-workflow');
    expect(screen.getByRole('heading', { name: 'Next step · Accept and start monitoring' })).toBeInTheDocument();
    expect(within(card(/^Next step/)).getByTestId('next-step-count')).toHaveTextContent('2 blockers');
    expect(within(next).getAllByTestId('next-step-blocker')).toHaveLength(2);
    expect(within(next).getByTestId('gate-link-definition')).toHaveAttribute('href', '/rca/c3/definition');
    expect(within(next).getByTestId('coded-cause-link')).toHaveAttribute('href', '/rca/c3/analysis#causes');
    const current = within(screen.getByRole('navigation', { name: 'Investigation stages' })).getByRole('listitem', { current: 'step' });
    expect(current).toHaveTextContent('Analysis');
    expect(within(next).getByTestId('workflow-recurrences')).toHaveTextContent('none');
  });

  it('analysis: the header has Back to investigation… (grey) and Accept and start monitoring… (primary, disabled with its blockers)', async () => {
    actAs('reliability_engineer', 'u-farid');
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c3');
    await loaded();
    const accept = await within(header()).findByTestId('workflow-move-monitoring');
    const back = within(header()).getByTestId('workflow-move-in-progress');
    expect(accept).toHaveTextContent('Accept and start monitoring…');
    expect(back).toHaveTextContent('Back to investigation…');
    expect(back.compareDocumentPosition(accept) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(accept).toBeDisabled();
    expect(accept).toHaveAccessibleDescription(/^2 blockers: /);
    expect(back).toBeEnabled();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('closure review, reza not independent: who decides in Next step, Approve disabled with the reason, the request record first', async () => {
    actAs('manager_approver', 'u-reza');
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c4');
    const next = await screen.findByTestId('next-step');
    expect(within(next).getByTestId('next-step-approver')).toHaveTextContent('An independent manager approver decides: you are not independent of the investigation (past investigator).');
    expect(within(next).getByTestId('workflow-recurrences')).toHaveTextContent('2');
    const approve = await within(header()).findByTestId('workflow-move-closed');
    expect(approve).toBeDisabled();
    const terms = within(await closure()).getAllByRole('term').map((term) => term.textContent);
    expect(terms.slice(0, 3)).toEqual(['Closure requested by', 'Effectiveness', 'Residual risk']);
  });

  it('Problem: statement, class, root cause, charter, lead and members as one card; Edit problem for writers', async () => {
    actAs('reliability_engineer', 'u-farid');
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c3');
    const facts = await screen.findByTestId('definition-summary');
    expect(within(facts).getAllByRole('term').map((term) => term.textContent)).toEqual(['Problem statement', 'Consequence class', 'Root cause', 'Team charter', 'Team lead', 'Team members']);
    expect(await within(facts).findByTestId('team-lead')).toHaveTextContent('Farid');
    expect(await within(facts).findByTestId('team-members')).toHaveTextContent('Leila');
    expect(within(card('Problem')).getByRole('link', { name: 'Edit problem' })).toHaveAttribute('href', '/rca/c3/definition');
    expect(within(card('Problem')).queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('a root cause the server flags as unsupported carries the "Not supported by evidence" label', async () => {
    const flagged = { ...ANALYSIS_READINESS, investigation: { blockers: [], advice: [{ code: 'ROOT_CAUSE_UNSUPPORTED', field: 'rootCause', message: 'root cause not supported by evidence' }] } };
    stubWorkspace({ answers: [[/\/rcas\/c3\/readiness$/, () => flagged], [/\/rcas\/c3$/, () => ({ ...ANALYSIS_CASE, rootCause: 'Worn screen pack' })], ...world()] });
    renderWorkspace('/rca/c3');
    expect(await screen.findByTestId('root-cause-unsupported')).toHaveTextContent('Not supported by evidence');
    expect(screen.getByTestId('next-step-advice')).toHaveTextContent('Advice · ');
  });

  it('D14: a realized difference under "Not enough evidence yet" reads "Not verifiable yet", the coverage on hover, never a figure', async () => {
    const outcome = {
      rcaId: 'c3', approvedHistoricalLoss: { lines: 0, quantities: [], values: [], basis: 'approved plan lines of approved periods.' }, claimedAvoided: [], note: '',
      realized: [{ actionId: 'a9', title: 'Retune the loop', metric: 'recurrences', expected: '0.16', observed: '0', difference: '-0.16', verdict: 'insufficient_evidence' }],
    };
    const actions = [{ id: 'a9', status: 'done', postAction: { effectiveness: { verdict: 'insufficient_evidence', reasons: ['too few run hours'], coverage: { post: '0', baseline: null, minimum: '0.8' } } } }];
    stubWorkspace({ answers: [[/\/rcas\/c3\/outcome$/, () => outcome], [/\/rcas\/c3\/actions$/, () => actions], ...world()] });
    renderWorkspace('/rca/c3');
    const realized = await screen.findByTestId('realized-not-verifiable');
    expect(realized).toHaveTextContent('Not verifiable yet');
    await waitFor(() => expect(realized.getAttribute('title')).toMatch(/^State data covers 0/));
    expect(screen.getByTestId('outcome-realized')).not.toHaveTextContent('fewer');
  });

  it('the Next step help holds the depth rules the server sends', async () => {
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c3');
    await screen.findByTestId('next-step');
    await userEvent.click(within(card(/^Next step/)).getByRole('button', { name: /^About this card/ }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('5-Why');
  });
});

describe('owner P03 D16: Edit problem', () => {
  it('"<investigation> › Edit problem": the parent link, the label row, Cancel and Save top right, no tabs, no hint lines, no "?"', async () => {
    actAs('reliability_engineer', 'u-farid');
    stubWorkspace({ answers: world() });
    renderWorkspace('/rca/c2/definition');
    const editor = await screen.findByTestId('case-editor', undefined, { timeout: 15000 });
    expect(screen.getByRole('heading', { level: 1, name: 'Edit problem' })).toBeInTheDocument();
    expect(within(header()).getByTestId('page-parent')).toHaveAttribute('href', '/rca/c2');
    expect(screen.getByRole('region', { name: 'Investigation state' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Investigation sections' })).toBeNull();
    expect(within(editor).getAllByRole('group').map((part) => part.querySelector('legend')?.textContent)).toEqual(['Investigation', 'Problem and charter', 'Root cause']);
    expect(within(editor).getByLabelText('Root cause')).not.toHaveAccessibleDescription(/automation never sets it/);
    expect(screen.queryAllByRole('button', { name: /^About / })).toHaveLength(0);
    expect(within(header()).getByTestId('save-case')).toHaveTextContent('Save');
    expect(within(header()).getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/rca/c2');
    fireEvent.change(within(editor).getByLabelText('Title'), { target: { value: 'Edited' } });
    fireEvent.click(within(header()).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Discard your changes?');
  }, 20000);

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
