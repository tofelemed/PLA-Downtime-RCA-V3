import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { listPage } from '@/test/v2-fetch';
import { actAs } from '@/test/acting-user';
import { NOW } from '../page19-fixtures';
import { renderWorkspace, stubWorkspace, viewportMatcher } from '../page19-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const entryOf = (patch: Record<string, unknown>) => ({
  entityType: 'rca_case', entityId: 'c1', actorId: 'u-farid', actorName: 'Farid', service: null, reason: null, revision: 9, changedFields: [], values: {},
  beforeHash: null, afterHash: null, detail: {}, ...patch,
});

/** The HDPE-TRAIN closed case's first History page as the before shot shows it (Asia/Tehran: 15:14Z is 18:44). */
const HISTORY = [
  entryOf({
    id: 'h1', at: '2026-10-19T15:14:00Z', action: 'rca_case.repaired', actorId: null, actorName: null, service: 'data_repair',
    changedFields: ['rca_actions', 'rca_five_why_analyses', 'rca_knowledge_base', 'description', 'evidence', 'event_diagram', 'residual_risk'],
    reason: 'Course wording removed from the investigation texts.',
  }),
  entryOf({ id: 'h2', at: '2026-10-18T14:41:00Z', action: 'rca_case.closed', actorId: 'u-maryam', actorName: 'Maryam', values: { status: { from: 'Closure Review', to: 'Closed' } }, changedFields: ['status', 'closureNote'] }),
  entryOf({ id: 'h3', at: '2026-10-18T14:40:00Z', action: 'rca_action.verified', entityType: 'rca_action', entityId: 'a1', changedFields: ['postAction'] }),
];

const historyAnswer = () => ({ ...listPage(HISTORY, 'next'), totalCount: 43 });
const list = () => screen.findByTestId('history-list', undefined, { timeout: 10000 });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('page 19 phase G: History (ruling 42)', () => {
  it('short plant dates, entities and fields in words, the pager unchanged', async () => {
    stubWorkspace({ answers: [[/\/rcas\/c1\/history$/, historyAnswer]] });
    renderWorkspace('/rca/c1/history');
    const table = await list();
    const [repair, closed, verified] = await within(table).findAllByTestId('history-entry');
    expect(within(table).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['When', 'By', 'Change']);
    expect(within(repair).getByRole('cell', { name: '19\u00a0Oct\u00a018:44' })).toBeInTheDocument();
    expect(within(closed).getByText('18 Oct 18:11')).toBeInTheDocument();
    expect(table.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(within(repair).getByTestId('history-actor')).toHaveTextContent('System (data repair)');
    expect(within(repair).getByTestId('history-fields').textContent).toBe(
      'Changed: Actions · 5-Why · Knowledge entry · Description · Evidence (which item changed was not recorded) · Event diagram · Residual risk',
    );
    expect(table.textContent).not.toMatch(/RCA five why analyses|RCA knowledge base|RCA actions/);
    expect(within(verified).getByTestId('history-fields').textContent).toBe('Changed: Effectiveness result');
    expect(table.textContent).not.toContain('Post action');
    expect(within(closed).getByTestId('history-value')).toHaveTextContent('Status: Closure review → Closed');
    await waitFor(() => expect(screen.getByText(/Page 1 of 3/)).toBeInTheDocument());
  }, 20000);

  it('owner P03 D13: no "?"; text lengths in words, the gateway as OT, a link names its record', async () => {
    const entries = [
      entryOf({ id: 'h4', at: '2026-10-18T10:00:00Z', action: 'rca_case.updated', values: { rootCauseLength: { from: 0, to: 89 } }, changedFields: ['rootCause'] }),
      entryOf({ id: 'h5', at: '2026-10-18T10:01:00Z', action: 'rca_case.updated', values: { statementLength: { from: 40, to: 0 } }, changedFields: ['statement'] }),
      entryOf({ id: 'h6', at: '2026-10-18T10:02:00Z', action: 'rca_case.updated', actorId: null, actorName: null, service: 'gateway', changedFields: ['status'] }),
      entryOf({ id: 'h7', at: '2026-10-18T10:05:00Z', action: 'rca_case_link.created', entityType: 'rca_case_link', entityId: 'l1', changedFields: ['linkType', 'targetId'], detail: { linkType: 'event', targetId: 'e1' } }),
    ];
    stubWorkspace({ answers: [[/\/rcas\/c1\/history$/, () => ({ ...listPage(entries), totalCount: 4 })]] });
    renderWorkspace('/rca/c1/history');
    const table = await list();
    const [written, cleared, gateway, link] = await within(table).findAllByTestId('history-entry');
    expect(screen.queryByRole('button', { name: 'About this card: History' })).toBeNull();
    expect(within(written).getByTestId('history-value')).toHaveTextContent(/^Root cause written$/);
    expect(within(cleared).getByTestId('history-value')).toHaveTextContent(/^Statement cleared$/);
    expect(table.textContent).not.toContain('characters');
    expect(within(gateway).getByTestId('history-actor')).toHaveTextContent('System (OT)');
    expect(await within(link).findByTestId('history-link')).toHaveTextContent(/Stop · 17\sOct\s08:00$/);
    expect(within(link).queryByTestId('history-fields')).toBeNull();
  });

  it('below 640 px an entry stacks: when · by, then the change, every fact kept', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubWorkspace({ answers: [[/\/rcas\/c1\/history$/, historyAnswer]] });
    renderWorkspace('/rca/c1/history');
    const table = await list();
    const [repair, closed] = await within(table).findAllByTestId('history-entry');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    expect(within(repair).getAllByRole('cell')).toHaveLength(1);
    const head = within(repair).getByTestId('history-when-by');
    expect(head).toHaveTextContent('19 Oct 18:44 · System (data repair)');
    expect(head.compareDocumentPosition(within(repair).getByTestId('history-action')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(repair).getByTestId('history-fields')).toHaveTextContent('Changed: Actions · 5-Why · Knowledge entry');
    expect(within(repair).getByTestId('history-reason')).toHaveTextContent('Reason: Course wording removed');
    expect(within(closed).getByTestId('history-when-by')).toHaveTextContent('18 Oct 18:11 · Maryam');
    expect(within(closed).getByTestId('history-value')).toHaveTextContent('Status: Closure review → Closed');
  });

  it('a rejected closure reads "Closure rejected", the word of its button and of the approval page (owner D35)', async () => {
    const rejected = entryOf({
      id: 'h9', at: '2026-10-17T10:00:00Z', action: 'rca_case.closure_rejected', actorId: 'u-maryam', actorName: 'Maryam',
      reason: 'Breakage continues at the old rate', values: { status: { from: 'Closure Review', to: 'Monitoring' } }, changedFields: ['status'],
    });
    stubWorkspace({ answers: [[/\/rcas\/c1\/history$/, () => ({ ...listPage([rejected]), totalCount: 1 })]] });
    renderWorkspace('/rca/c1/history');
    const [entry] = await within(await list()).findAllByTestId('history-entry');
    expect(within(entry).getByTestId('history-action')).toHaveTextContent('Closure rejected');
    expect(within(entry).getByTestId('history-reason')).toHaveTextContent('Reason: Breakage continues at the old rate');
    expect(entry.textContent).not.toMatch(/sent back|returned/i);
  });
});
