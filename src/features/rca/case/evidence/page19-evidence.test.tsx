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

const card = () => screen.findByTestId('evidence-card', {}, { timeout: 15000 });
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

describe('P03 §8 item 19: the Evidence items card', () => {
  it('"Evidence items" with search and Type in the head, no "?", no type counts, "Add evidence" for a writer', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c2/evidence');
    const evidence = await card();
    expect(within(evidence).getByRole('heading', { level: 2 })).toHaveTextContent(/^Evidence items$/);
    expect(within(evidence).queryByRole('button', { name: /^About this card: / })).toBeNull();
    const search = within(evidence).getByRole('searchbox', { name: 'Search evidence' });
    const toolbar = within(evidence).getByTestId('evidence-toolbar');
    expect(toolbar).toContainElement(search);
    expect(within(toolbar).getByLabelText('Type')).toBeInTheDocument();
    expect(within(evidence).queryByLabelText('Evidence by type')).toBeNull();
    expect(within(evidence).getByTestId('add-evidence')).toHaveAttribute('href', '/rca/c2/evidence/new');
  });

  it('one value per cell: Evidence · Type · 5P · Observed · Verified · Requested from · Request due · Request · Files', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c1/evidence');
    await card();
    const headers = within(screen.getByTestId('evidence-list')).getAllByRole('columnheader').map((th) => th.textContent);
    expect(headers).toEqual(['Evidence', 'Type', '5P', 'Observed', 'Verified', 'Requested from', 'Request due', 'Request', 'Files']);
    const oil = cellsOf('Lubricant sample analysis');
    expect(oil[2]).toHaveTextContent(/^Parts$/);
    expect(oil[3]).toHaveTextContent(/^17 Oct 10:30$/);
    expect(oil[4]).toHaveTextContent(/^Verified$/);
    await waitFor(() => expect(oil[5]).toHaveTextContent(/^Leila$/));
    expect(oil[6]).toHaveTextContent(/^18 Oct$/);
    const done = within(oil[7]).getByText('Done').closest('[data-tone]') as HTMLElement;
    expect(done).toHaveAttribute('data-tone', 'success');
    expect(cellsOf('Gearbox trip record (historian)')[1]).toHaveTextContent(/^Time series$/);
    expect(cellsOf('Inspection photographs')[7]).toHaveTextContent(/^No request$/);
    expect(cellsOf('Inspection photographs')[8]).toHaveTextContent(/^2$/);
  });

  it('the draft: no type reads "Not recorded", an unchecked item "Not verified", an overdue request stays a warning', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c2/evidence');
    await card();
    expect(cellsOf('Vibration trend export')[1]).toHaveTextContent(/^Not recorded$/);
    expect(cellsOf('Vibration trend export')[4]).toHaveTextContent(/^Not verified$/);
    expect(cellsOf('Vibration trend export')[7]).toHaveTextContent(/^No request$/);
    const pending = within(rowOf('Screen pack photographs')).getByText('Pending').closest('[data-tone]');
    expect(pending).toHaveAttribute('data-tone', 'warning');
    expect(within(rowOf('Screen pack photographs')).getByTestId('evidence-task-overdue')).toHaveAttribute('data-tone', 'warning');
  });

  it('the whole row opens the item', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c1/evidence');
    await card();
    fireEvent.click(rowOf('Lubricant sample analysis'));
    await waitFor(() => expect(where.current).toBe('/rca/c1/evidence/ev-2'));
  });

  it('below 640 px each row stacks and still opens the item', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c1/evidence');
    await card();
    const list = screen.getByTestId('evidence-list');
    expect(within(list).getAllByRole('columnheader')).toHaveLength(1);
    const row = within(list).getByText('Lubricant sample analysis').closest('tr') as HTMLElement;
    expect(within(row).getByTestId('evidence-stacked')).toHaveTextContent('Document · Parts');
    fireEvent.click(row);
    await waitFor(() => expect(where.current).toBe('/rca/c1/evidence/ev-2'));
  });

  it('a filter that finds nothing offers to clear the filters', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c1/evidence');
    fireEvent.change(within(await card()).getByRole('searchbox', { name: 'Search evidence' }), { target: { value: 'zzz' } });
    const empty = await screen.findByTestId('own-empty');
    expect(empty).toHaveTextContent('No evidence matches these filters.');
    fireEvent.click(within(empty).getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(screen.getByTestId('evidence-list')).toHaveTextContent('Lubricant sample analysis'));
  });
});

describe('P03 D16: the evidence item sub page', () => {
  it('"<investigation> › <item>", no "?", short dates; "Verified by Farid, 18 Oct 18:00"', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c1/evidence/ev-2');
    await screen.findByTestId('evidence-detail-card');
    const head = screen.getByTestId('sub-page-head');
    expect(within(head).getByRole('heading', { level: 2, name: 'Lubricant sample analysis' })).toBeInTheDocument();
    expect(within(head).getByTestId('sub-page-parent')).toHaveAttribute('href', '/rca/c1/evidence');
    expect(screen.queryByRole('link', { name: 'All evidence' })).toBeNull();
    expect(screen.queryAllByRole('button', { name: /^About this card: / })).toHaveLength(0);
    expect(within(screen.getByTestId('evidence-detail')).getByText('Observed at').nextElementSibling).toHaveTextContent(/^17 Oct 10:30$/);
    await waitFor(() => expect(screen.getByTestId('evidence-verified')).toHaveTextContent(/^Verified by Farid, 18 Oct 18:00$/));
    const request = screen.getByTestId('evidence-request-card');
    expect(within(request).getByText('Done').closest('[data-tone]')).toHaveAttribute('data-tone', 'success');
    expect(within(request).getByText('Request due').nextElementSibling).toHaveTextContent(/^18 Oct$/);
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

describe('P03 D10 / D11: Add evidence as a step form', () => {
  it('Details · Classification · Request · Files · Review; Next says why it is closed until a title is written', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c2/evidence/new');
    const form = await screen.findByTestId('evidence-form');
    expect(within(screen.getByTestId('sub-page-head')).getByRole('heading', { level: 2, name: 'Add evidence' })).toBeInTheDocument();
    for (const step of ['Details', 'Classification', 'Request', 'Files', 'Review']) expect(within(form).getByText(step)).toBeInTheDocument();
    const next = within(form).getByTestId('evidence-form-next');
    expect(next).toBeDisabled();
    expect(next).toHaveAccessibleDescription('Enter a title.');
    fireEvent.change(within(form).getByLabelText(/^Title/), { target: { value: 'Seal photo' } });
    expect(next).toBeEnabled();
  });

  it('D11: Type, 5P, severity and request status start empty', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c2/evidence/new');
    const form = await screen.findByTestId('evidence-form');
    expect(within(form).getByLabelText('Type')).toHaveValue('');
    fireEvent.change(within(form).getByLabelText(/^Title/), { target: { value: 'Seal photo' } });
    fireEvent.click(within(form).getByTestId('evidence-form-next'));
    expect(await within(form).findByLabelText('5P category')).toHaveValue('');
    expect(within(form).getByLabelText('Severity')).toHaveValue('');
    fireEvent.click(within(form).getByTestId('evidence-form-next'));
    expect(await within(form).findByLabelText('Request status')).toHaveValue('');
  });

  it('a time-series item shows its historian query on Details; no part hints and no "?"', async () => {
    stubWorkspace({ answers: WITH_EVIDENCE });
    renderWorkspace('/rca/c2/evidence/ev-7/edit');
    const form = await screen.findByTestId('evidence-form');
    expect(within(form).getByRole('group', { name: 'Time series (PI historian)' })).not.toHaveAccessibleDescription();
    fireEvent.click(within(form).getByTestId('evidence-form-next'));
    expect(await within(form).findByLabelText('Verified')).not.toBeChecked();
    expect(within(form).queryByText('Who verified it and when are recorded on save.')).toBeNull();
    expect(within(form).queryByRole('button', { name: /^About / })).toBeNull();
  });
});
