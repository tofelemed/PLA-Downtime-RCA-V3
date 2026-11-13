import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { RcaEvidenceItem } from '@/api/v2/types/rca';
import { actAs } from '@/test/acting-user';
import { CLOSED_CASE, DRAFT_CASE, NOW } from '../page19-fixtures';
import { renderWorkspace, stubWorkspace, viewportMatcher, where, type Answer } from '../page19-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

/** Page 19 phase C records: the closed case's four evidence items (before screenshots) and the draft's odd ones. */
const itemOf = (patch: Partial<RcaEvidenceItem> & Pick<RcaEvidenceItem, 'id' | 'title'>): RcaEvidenceItem => ({
  description: null, type: 'Document', source: null, collectedAt: null, collectedBy: null, category: null, location: null, occurredAt: null,
  assetId: null, severity: 'Medium', tags: [], verified: true, fiveP: 'Parts', task: null, taskDueDate: null, taskStatus: 'pending',
  taskAssigneeId: null, verifiedBy: null, verifiedAt: null, nodeIds: [], timeSeries: null, attachments: [], ...patch,
});

const TRIP_RECORD = itemOf({
  id: 'ev-1', title: 'Gearbox trip record (historian)', type: 'Time Series', fiveP: 'Process', task: 'Export the historian trip sequence',
  taskAssigneeId: 'u-omid', taskDueDate: '2026-10-19', taskStatus: 'completed',
});
const OIL_SAMPLE = itemOf({
  id: 'ev-2', title: 'Lubricant sample analysis', source: 'LAB-OIL-EXT1-20261017', occurredAt: '2026-10-17T07:00:00Z', severity: 'High', tags: ['oil', 'lab'],
  task: 'Take the post-trip gearbox oil sample', taskAssigneeId: 'u-leila', taskDueDate: '2026-10-18', taskStatus: 'completed',
  collectedBy: 'u-leila', collectedAt: '2026-10-17T07:35:00Z', verifiedBy: 'u-farid', verifiedAt: '2026-10-18T14:30:00Z',
});
const PHOTOS = itemOf({
  id: 'ev-3', title: 'Inspection photographs', type: 'Photo', taskStatus: null,
  attachments: [{ fileName: 'a.jpg', name: 'teeth.jpg', contentType: 'image/jpeg', size: 2048 }, { fileName: 'b.jpg', name: 'oil.jpg', contentType: 'image/jpeg', size: 4096 }],
});
const PM_HISTORY = itemOf({ id: 'ev-4', title: 'Maintenance history and inspection plan', fiveP: 'Paper', task: 'Collect the PM history', taskStatus: 'completed', taskDueDate: '2026-10-17' });

const NO_TYPE = itemOf({ id: 'ev-5', title: 'Vibration trend export', type: null, fiveP: null, verified: null, taskStatus: null });
const OVERDUE = itemOf({ id: 'ev-6', title: 'Screen pack photographs', type: 'Photo', verified: false, task: 'Photograph the blinded screen pack', taskAssigneeId: 'u-omid', taskDueDate: '2026-11-08', taskStatus: 'pending' });
const SERIES = itemOf({
  id: 'ev-7', title: 'Cutter vibration trend', type: 'Time Series', verified: false,
  timeSeries: { provider: 'pi', streams: 'PEL.VIB', mode: 'summary', start: '2026-10-24T04:30:00Z', end: '2026-10-24T06:30:00Z', interval: null, intervals: 12, summaryTypes: 'max' },
});

const WITH_EVIDENCE: readonly [RegExp, Answer][] = [
  [/\/rcas\/c1$/, () => ({ ...CLOSED_CASE, evidence: [TRIP_RECORD, OIL_SAMPLE, PHOTOS, PM_HISTORY] })],
  [/\/rcas\/c2$/, () => ({ ...DRAFT_CASE, evidence: [NO_TYPE, OVERDUE, SERIES] })],
];

const card = () => screen.findByTestId('evidence-card');
const rowOf = (title: string) => within(screen.getByTestId('evidence-list')).getByText(title).closest('tr') as HTMLElement;
const cellsOf = (title: string) => within(rowOf(title)).getAllByRole('cell');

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

describe('page 19 phase C: the evidence list (rulings 18–20, Ask 4)', () => {
  it('the Evidence card: no count, one help, the unlabelled search on the line of the type counts', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c1/evidence');
    const evidence = await card();
    expect(within(evidence).getByRole('heading', { level: 2 })).toHaveTextContent(/^Evidence$/);
    expect(within(evidence).queryByTestId('card-count')).toBeNull();
    expect(within(evidence).getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    const search = within(evidence).getByRole('searchbox', { name: 'Search evidence' });
    expect(search).toHaveAttribute('placeholder', 'Title, type, request or collector');
    expect(within(evidence).queryByText('Search evidence')).toBeNull();
    const byType = within(evidence).getByLabelText('Evidence by type');
    expect(byType.textContent).toBe('Photo 1Document 2Video 0Note 0Time series 1');
    expect(within(evidence).getByTestId('evidence-toolbar')).toContainElement(byType);
    expect(within(evidence).getByTestId('evidence-toolbar')).toContainElement(search);
  });

  it('the help names the 5P categories, the evidence request and the absence words', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c1/evidence');
    fireEvent.click(within(await card()).getByRole('button', { name: 'About this card: Evidence' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'About evidence' })).toBeInTheDocument();
    const help = within(dialog).getByTestId('card-help-body');
    expect(help).toHaveTextContent('Photos, documents, notes and historian queries collected for this investigation.');
    expect(help).toHaveTextContent('Parts, Paper, People, Place, Process.');
    expect(help).toHaveTextContent(/it is not a task in Task Management/);
    expect(help).toHaveTextContent(/“Not recorded”.*“No request”.*“Not verified”/);
    expect(help.textContent).not.toMatch(/Ask 4/);
  });

  it('request status is a badge with its glyph; absence words; short due days; Overdue kept', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c1/evidence');
    await card();
    const done = within(rowOf('Lubricant sample analysis')).getByText('Done').closest('[data-tone]') as HTMLElement;
    expect(done).toHaveAttribute('data-tone', 'success');
    expect(done.querySelector('svg')).not.toBeNull();
    expect(cellsOf('Lubricant sample analysis')[5]).toHaveTextContent(/^18 Oct$/);
    expect(cellsOf('Lubricant sample analysis')[7]).toHaveTextContent(/^Verified$/);
    expect(cellsOf('Gearbox trip record (historian)')[1]).toHaveTextContent(/^Time series$/);
    expect(cellsOf('Inspection photographs')[6]).toHaveTextContent(/^No request$/);
    expect(within(cellsOf('Inspection photographs')[6]).queryByText('No request')?.closest('[data-tone]')).toBeNull();
    expect(cellsOf('Inspection photographs')[8]).toHaveTextContent(/^2$/);
  });

  it('the draft: no type reads "Not recorded", an unchecked or unknown item "Not verified", an overdue request stays a warning', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c2/evidence');
    await card();
    expect(cellsOf('Vibration trend export')[1]).toHaveTextContent(/^Not recorded$/);
    expect(cellsOf('Vibration trend export')[7]).toHaveTextContent(/^Not verified$/);
    expect(cellsOf('Vibration trend export')[6]).toHaveTextContent(/^No request$/);
    expect(cellsOf('Screen pack photographs')[7]).toHaveTextContent(/^Not verified$/);
    const pending = within(rowOf('Screen pack photographs')).getByText('Pending').closest('[data-tone]');
    expect(pending).toHaveAttribute('data-tone', 'warning');
    expect(within(rowOf('Screen pack photographs')).getByTestId('evidence-task-overdue')).toHaveAttribute('data-tone', 'warning');
    expect(within(screen.getByLabelText('Evidence by type')).getByText('Not recorded 1')).toBeInTheDocument();
  });

  it('below 640 px each row stacks with every fact and still opens the item', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c1/evidence');
    await card();
    const list = screen.getByTestId('evidence-list');
    expect(within(list).getAllByRole('columnheader')).toHaveLength(1);
    const row = within(list).getByText('Lubricant sample analysis').closest('tr') as HTMLElement;
    const lines = within(row).getByTestId('evidence-stacked');
    expect(lines).toHaveTextContent('Document · Parts');
    await waitFor(() => expect(lines).toHaveTextContent('Take the post-trip gearbox oil sample · from Leila'));
    expect(lines).toHaveTextContent(/18 Oct\s*Done/);
    expect(lines).toHaveTextContent('Verified · 0 files');
    fireEvent.click(row);
    await waitFor(() => expect(where.current).toBe('/rca/c1/evidence/ev-2'));
  });

  it('a search that finds nothing offers to clear it', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c1/evidence');
    fireEvent.change(within(await card()).getByRole('searchbox', { name: 'Search evidence' }), { target: { value: 'zzz' } });
    const empty = await screen.findByTestId('own-empty');
    expect(empty).toHaveTextContent('No evidence matches the search.');
    fireEvent.click(within(empty).getByRole('button', { name: 'Clear search' }));
    await waitFor(() => expect(screen.getByTestId('evidence-list')).toHaveTextContent('Lubricant sample analysis'));
  });
});

describe('page 19 phase C: the evidence item (ruling 21)', () => {
  it('"All evidence" above; one help on the item card only; short dates; "Verified by Farid, 18 Oct 18:00"', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c1/evidence/ev-2');
    const item = await screen.findByTestId('evidence-detail-card');
    expect(screen.getByRole('link', { name: 'All evidence' })).toHaveAttribute('href', '/rca/c1/evidence');
    expect(screen.getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    expect(within(item).getByRole('button', { name: 'About this card: Lubricant sample analysis' })).toBeInTheDocument();
    expect(screen.queryByTestId('card-count')).toBeNull();
    expect(within(screen.getByTestId('evidence-detail')).getByText('Observed at').nextElementSibling).toHaveTextContent(/^17 Oct 10:30$/);
    await waitFor(() => expect(screen.getByTestId('evidence-verified')).toHaveTextContent(/^Verified by Farid, 18 Oct 18:00$/));
    const request = screen.getByTestId('evidence-request-card');
    expect(within(request).getByText('Done').closest('[data-tone]')).toHaveAttribute('data-tone', 'success');
    expect(within(request).getByText('Request due').nextElementSibling).toHaveTextContent(/^18 Oct$/);
    expect(screen.getByText('Collected').nextElementSibling).toHaveTextContent(/^Leila · 17 Oct 11:05$/);
  });

  it('the item help: source, observed and collected, 5P, verified stamps, request is not a task', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c1/evidence/ev-2');
    fireEvent.click(within(await screen.findByTestId('evidence-detail-card')).getByRole('button', { name: /^About this card: / }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'About this evidence item' })).toBeInTheDocument();
    const headings = within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
    expect(headings).toEqual(['What it shows', 'Source', 'Observed and collected', '5P category', 'Verified', 'Evidence request']);
  });

  it('an item without a type, a check or a request says so', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c2/evidence/ev-5');
    const facts = await screen.findByTestId('evidence-detail');
    expect(within(facts).getByText('Type').nextElementSibling).toHaveTextContent(/^Not recorded$/);
    expect(screen.getByTestId('evidence-verified')).toHaveTextContent(/^Not verified$/);
    expect(within(screen.getByTestId('evidence-request-card')).getByText('Request status').nextElementSibling).toHaveTextContent(/^No request$/);
  });
});

describe('page 19 phase C: the evidence form (ruling 22)', () => {
  it('titled parts, "Request due", and Save says why it is disabled', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c2/evidence/new');
    const form = await screen.findByTestId('evidence-form');
    for (const part of ['Details', 'Classification', 'Evidence request', 'Files']) expect(within(form).getByRole('group', { name: part })).toBeInTheDocument();
    expect(within(form).queryByRole('group', { name: /^Time series/ })).toBeNull();
    expect(within(form).getByLabelText('Request due')).toBeInTheDocument();
    expect(within(form).queryByLabelText('Due date')).toBeNull();
    const save = within(form).getByTestId('save-evidence');
    expect(save).toBeDisabled();
    expect(save).toHaveAccessibleDescription('Enter a title.');
    fireEvent.change(within(form).getByLabelText(/^Title/), { target: { value: 'Seal photo' } });
    expect(save).toBeEnabled();
    expect(within(form).queryByTestId('disabled-reason')).toBeNull();
  });

  it('the historian query is its own part for a time series; the file and query notes are part hints, not ⓘ', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c2/evidence/ev-7/edit');
    const form = await screen.findByTestId('evidence-form');
    const parts = Array.from(form.querySelectorAll(':scope > fieldset > legend')).map((legend) => legend.textContent);
    expect(parts).toEqual(['Details', 'Time series (PI historian)', 'Classification', 'Evidence request', 'Files']);
    expect(within(form).getByRole('group', { name: 'Time series (PI historian)' })).toHaveAccessibleDescription('Record which streams and window support this evidence.');
    expect(within(form).getByRole('group', { name: 'Files' })).toHaveAccessibleDescription('Photos, documents, spreadsheets or videos (up to 25 MB each).');
    expect(within(form).getByLabelText('Verified')).not.toBeChecked();
    expect(within(form).getByText('Who verified it and when are recorded on save.')).toBeInTheDocument();
    expect(within(form).queryByRole('button', { name: /^About / })).toBeNull();
  });
});
