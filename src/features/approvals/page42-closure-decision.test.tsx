import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import type { ApprovalChanges } from '@/api/v2/types/approvals';
import { CLOSED_CASE, readinessOf } from '@/features/rca/case/page19-fixtures';
import { actAs } from '@/test/acting-user';
import { approvalItem } from '@/test/approval-item';
import { jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { addressOf, renderDetail } from './page42-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'UTC', source: 'tenant', loading: false }) }));

const REQUESTED_AT = '2026-11-14T11:53:00.000000Z';
const NO_TARGET = { periodId: null, planId: null, revision: null, monthKey: null, eventId: null, profileId: null };

/** The demo plant's pending closure (UI review 42.6–42.9): requested by Viktor Petrov on 14 Nov 11:53. */
const CLOSURE = approvalItem({
  id: 'rca-1', commandId: 'rca-1', kind: 'rca-closure', kindLabel: 'RCA closure', title: 'Cutter knife breakage on the pelletizer', state: 'Closure Review',
  summary: '', createdAt: REQUESTED_AT, unitName: 'Pelletizer', authorId: 'u-viktor', authorName: 'Viktor Petrov', requiredRoles: ['manager_approver'],
  reviewHref: '/rca/rca-1#rca-workflow', resource: null, version: null, supersede: false, actions: [], target: NO_TARGET,
});

const field = (key: string, label: string, after: string, format: ApprovalChanges['fields'][number]['format'] = 'text') =>
  ({ key, label, before: null, after, unit: null, currency: null, format, group: null, changed: false });
const CHANGES: ApprovalChanges = {
  kind: 'rca-closure', id: 'rca-1', mode: 'full', beforeLabel: null, afterLabel: 'Pending',
  fields: [
    field('title', 'Investigation', 'Cutter knife breakage on the pelletizer'),
    field('status', 'Status', 'Closure Review'),
    field('residualRisk', 'Residual risk', 'Knives are inspected every shift'),
    field('effectivenessVerdict', 'Effectiveness verdict', 'insufficient_evidence'),
    field('closureRequestedBy', 'Closure requested by', 'Viktor Petrov'),
    field('closureRequestedAt', 'Closure requested', '2026-11-14T11:53:00Z', 'instant'),
  ],
};

const REVIEW_CASE = {
  ...CLOSED_CASE, id: 'rca-1', title: 'Cutter knife breakage on the pelletizer', status: 'Closure Review', closureApprovedBy: null, closureApprovedAt: null,
  actualCloseDate: null, closureNote: null, closureRequestedBy: 'u-viktor', closureRequestedAt: '2026-11-14T11:53:00Z', residualRisk: 'Knives are inspected every shift',
};
const READINESS = {
  ...readinessOf(REVIEW_CASE), status: 'Closure Review',
  next: [{ to: 'Monitoring', gates: ['independent_approval', 'note'] }, { to: 'Closed', gates: ['independent_approval'] }],
  investigation: { blockers: [], advice: [{ code: 'FISHBONE_SUGGESTED', field: 'tools', message: 'a fishbone would help' }] },
  closure: { blockers: [], effectiveness: 'insufficient_evidence', rootCauseRule: { coded: true, codedRootCauses: 1 } },
  approver: { canApprove: true, reason: null },
  linkedRecurrences: 2,
};

function reply(call: V2Call): Response | undefined {
  const path = call.url.pathname;
  if (path.endsWith('/changes')) return jsonResponse(200, CHANGES);
  if (path.includes('/approval-inbox/')) return jsonResponse(200, CLOSURE);
  if (path.endsWith('/rcas/rca-1/readiness')) return jsonResponse(200, READINESS);
  if (path.endsWith('/rcas/rca-1')) return jsonResponse(200, REVIEW_CASE);
  if (path.endsWith('/rcas/rca-1/actions')) return jsonResponse(200, []);
  if (path.endsWith('/rca-policies/current')) return jsonResponse(200, { version: 1, effectiveness: { minExposureHours: 720 } });
  return undefined;
}

const open = async () => {
  stubV2Fetch(reply);
  renderDetail(addressOf(CLOSURE));
  await screen.findByTestId('workflow-panel');
  await screen.findByTestId('approval-changes');
};
const decisionCard = () => screen.getByRole('region', { name: 'Your decision' });
const changesCard = () => screen.getByRole('region', { name: 'What changes' });
const rowLabels = () => within(changesCard()).getAllByTestId('approval-change-row').map((row) => within(row).getByRole('rowheader').textContent);
const countOf = (words: string) => (document.body.textContent ?? '').split(words).length - 1;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-14T12:00:00Z'));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('manager_approver', 'approver-1');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('page 42: an RCA closure (fix round 3, UI review 42.6–42.9)', () => {
  it('42.6: the request line dates the closure request, once on the page', async () => {
    await open();
    expect(within(decisionCard()).getByTestId('approval-request-line')).toHaveTextContent('Requested by Viktor Petrov · created 14 Nov 11:53 · to be decided by Manager (approver)');
    expect(countOf('Viktor Petrov')).toBe(1);
    expect(countOf('14\u00a0Nov\u00a011:53')).toBe(1);
  });

  it('42.7: What changes has its own basis line for a closure, never "New record"', async () => {
    await open();
    expect(within(changesCard()).getByTestId('approval-changes-basis')).toHaveTextContent('Closure requested for this investigation: approve or reject the closure below.');
    expect(document.body.textContent).not.toContain('New record');
    fireEvent.click(within(changesCard()).getByRole('button', { name: 'About this card: What changes' }));
    const help = await screen.findByRole('dialog', { name: 'About what changes' });
    expect(within(help).getByText(/The investigation as it asks for closure/)).toBeInTheDocument();
    expect(help.textContent).not.toContain('no approved version before it');
  });

  it('42.8: the closure decision lies unframed in "Your decision", with the card’s one help', async () => {
    await open();
    const card = decisionCard();
    expect(within(card).getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    expect(within(card).queryAllByRole('region')).toHaveLength(0);
    expect(screen.queryByRole('heading', { name: 'Workflow' })).toBeNull();
    expect(within(card).queryByText('Closure requested by')).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'About this card: Your decision' }));
    const help = await screen.findByRole('dialog', { name: 'About your decision' });
    for (const words of [/frozen when closure is requested/, /Required to reject the closure/, /thresholds are frozen/]) expect(within(help).getByText(words)).toBeInTheDocument();
  });

  it('42.8: every control and rule stays: the reason, Reject disabled with its reason, Approve, the advice, the root-cause rule, the same-problem events', async () => {
    await open();
    const card = decisionCard();
    expect(within(card).getByRole('textbox', { name: 'Reason (to reject the closure)' })).toBeInTheDocument();
    const reject = within(card).getByRole('button', { name: 'Reject the closure' });
    expect(reject).toBeDisabled();
    expect(within(card).getByText('Write a reason to reject the closure.')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Approve the closure' })).toBeEnabled();
    expect(within(card).getByTestId('investigation-advice')).toHaveTextContent('A fishbone would help');
    expect(within(card).getByTestId('workflow-coded-root-causes')).toHaveTextContent('Coded root causes: 1');
    expect(within(card).getByTestId('workflow-recurrences')).toHaveTextContent('2 linked to this investigation by the triggers since it opened');
  });

  it('42.9: the verdict reads one word and tone in both places; no Status row; who asked and when only on the request line', async () => {
    await open();
    const row = within(changesCard()).getAllByTestId('approval-change-row').find((entry) => within(entry).getByRole('rowheader').textContent === 'Effectiveness verdict') as HTMLElement;
    expect(within(row).getByText('Not enough evidence yet').closest('[data-tone]')).toHaveAttribute('data-tone', 'warning');
    expect(document.body.textContent).not.toMatch(/Insufficient evidence|Closure Review/);
  });
});

describe('page 42: an RCA closure (fix round 5, UI review 42.10–42.12)', () => {
  it('42.10: each fact once: the verdict and the residual risk only in What changes, the verdict frozen there; no Investigation row', async () => {
    await open();
    expect(rowLabels()).toEqual(['Residual risk', 'Effectiveness verdict']);
    const verdict = within(changesCard()).getAllByTestId('approval-change-row')[1];
    expect(verdict).toHaveTextContent('Not enough evidence yet (frozen when closure was requested)');
    expect(within(decisionCard()).queryByTestId('workflow-verdict')).toBeNull();
    expect(within(decisionCard()).queryByText('Residual risk')).toBeNull();
    for (const words of ['Not enough evidence yet', 'Knives are inspected every shift', 'Cutter knife breakage on the pelletizer']) expect(countOf(words), words).toBe(1);
  });

  it('42.11: the reason names only the move offered, label and hint', async () => {
    await open();
    const reason = within(decisionCard()).getByRole('textbox', { name: 'Reason (to reject the closure)' });
    expect(reason).toHaveAccessibleDescription('Required to reject the closure: say why, in a sentence.');
    expect(document.body.textContent).not.toContain('to go back, reject or reopen');
  });

  it('42.12: the facts the decision rests on first, in aligned label and value columns; then the reason; the buttons end the card', async () => {
    await open();
    const card = decisionCard();
    const facts = within(card).getByTestId('workflow-decision-facts');
    expect(facts.className).toContain('sm:grid-cols-[minmax(8rem,12rem)_minmax(0,1fr)]');
    expect([...facts.querySelectorAll('dt')].map((term) => term.textContent)).toEqual(['Root cause rule', 'Same-problem events', 'Advice (does not block)']);
    const reason = within(card).getByRole('textbox', { name: 'Reason (to reject the closure)' });
    expect(facts.compareDocumentPosition(reason) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const controls = [...card.querySelectorAll('button, a[href], textarea, input, select')];
    expect(controls.at(-1)).toBe(within(card).getByRole('button', { name: 'Approve the closure' }));
  });
});
