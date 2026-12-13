import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { approvalItem } from '@/test/approval-item';
import type { V2Call } from '@/test/v2-fetch';
import { NOW, renderMyWork, stubMyWork, where } from './page36-test-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('SuperAdmin', 'admin');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const tabRow = () => screen.getByRole('navigation', { name: 'My work tabs' });
const tab = (name: string) => within(tabRow()).queryByRole('link', { name });
const actionRequest = (calls: V2Call[]) => calls.filter((call) => call.url.pathname.endsWith('/rca-actions')).at(-1);

describe('page 36: header, tabs and foot strip (rulings 1–3; owner 13 Dec 2026)', () => {
  it('the eyebrow "Daily operations" above the title', () => {
    stubMyWork();
    renderMyWork();
    const header = screen.getByRole('heading', { level: 1, name: 'My work' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Daily operations')).toBeInTheDocument();
  });

  it('the shared tab row as links, To approve first for an approver; the current one marked; no tablist', () => {
    stubMyWork();
    renderMyWork();
    expect(within(tabRow()).getAllByRole('link').map((link) => link.textContent)).toEqual(['To approve', 'Periods', 'RCA actions', 'Tasks']);
    expect(tab('To approve')).toHaveAttribute('href', '/my-queue');
    expect(tab('Periods')).toHaveAttribute('href', '/my-queue?tab=periods');
    expect(tab('RCA actions')).toHaveAttribute('href', '/my-queue?tab=rca-actions');
    expect(tab('Tasks')).toHaveAttribute('href', '/my-queue?tab=tasks');
    expect(tab('To approve')).toHaveAttribute('aria-current', 'page');
    expect(tab('Tasks')).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('my-work-tab-tasks')).toBe(tab('Tasks'));
    expect(screen.queryByRole('tablist')).toBeNull();
    fireEvent.click(tab('Tasks') as HTMLElement);
    expect(where.current).toBe('/my-queue?tab=tasks');
    expect(tab('Tasks')).toHaveAttribute('aria-current', 'page');
  });

  it.each(['/my-queue', '/my-queue?tab=periods', '/my-queue?tab=rca-actions', '/my-queue?tab=tasks'])('no foot strip "Next" link at %s (owner 9 Dec 2026)', (entry) => {
    stubMyWork();
    renderMyWork(entry);
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });
});

describe('page 36: the first tab by role (Ask 1, ruling 19; owner 13 Dec 2026)', () => {
  it.each(['reliability_engineer', 'quality_approver', 'production_accountant', 'manager_approver'])('%s decides approvals: opens on To approve', (role) => {
    actAs(role);
    stubMyWork();
    renderMyWork();
    expect(tab('To approve')).toHaveAttribute('aria-current', 'page');
    expect(tab('To approve')).toHaveAttribute('href', '/my-queue');
    expect(screen.getByTestId('approval-inbox')).toBeInTheDocument();
  });

  it('UI review 36.3 (Ask 1 (b)): after To approve, a reader without a period role reads RCA actions · Periods · Tasks', () => {
    actAs('reliability_engineer', 'farid');
    stubMyWork();
    renderMyWork();
    expect(within(tabRow()).getAllByRole('link').map((link) => link.textContent)).toEqual(['To approve', 'RCA actions', 'Periods', 'Tasks']);
    expect(tab('Periods')).toHaveAttribute('href', '/my-queue?tab=periods');
    expect(tab('Tasks')).toHaveAttribute('href', '/my-queue?tab=tasks');
  });

  it('a production accountant reads To approve · Periods · RCA actions · Tasks', () => {
    actAs('production_accountant');
    stubMyWork();
    renderMyWork();
    expect(within(tabRow()).getAllByRole('link').map((link) => link.textContent)).toEqual(['To approve', 'Periods', 'RCA actions', 'Tasks']);
  });

  it('a viewer decides nothing: no To approve, RCA actions first', () => {
    actAs('viewer');
    stubMyWork();
    renderMyWork('/my-queue?tab=approve');
    expect(tab('To approve')).toBeNull();
    expect(tab('RCA actions')).toHaveAttribute('aria-current', 'page');
    expect(tab('RCA actions')).toHaveAttribute('href', '/my-queue');
    expect(screen.queryByTestId('approval-inbox')).toBeNull();
  });

  it('an operator: no Periods; To approve (duplicate stops), then RCA actions and Tasks', () => {
    actAs('operator', 'omid');
    stubMyWork();
    renderMyWork();
    expect(tab('Periods')).toBeNull();
    expect(within(tabRow()).getAllByRole('link').map((link) => link.textContent)).toEqual(['To approve', 'RCA actions', 'Tasks']);
    expect(tab('Tasks')).toHaveAttribute('href', '/my-queue?tab=tasks');
  });

  it('an explicit ?tab=periods wins', () => {
    actAs('reliability_engineer');
    stubMyWork();
    renderMyWork('/my-queue?tab=periods');
    expect(tab('Periods')).toHaveAttribute('aria-current', 'page');
  });
});

describe('My work › To approve (owner 13 Dec 2026)', () => {
  const card = () => screen.getByRole('region', { name: 'Records waiting for a decision' });

  it('the approvals list in one card, its workflow filter at the right of the card head; no "Pending approvals" link', async () => {
    const calls = stubMyWork({ approvals: [approvalItem()] });
    renderMyWork('/my-queue?tab=approve');
    await screen.findByText('Extruder HDPE');
    const select = within(card()).getByRole('combobox', { name: 'Workflow' }) as HTMLSelectElement;
    expect(select.selectedOptions[0].textContent).toBe('All approvals');
    expect(select.closest('[data-testid="section-head"]')).not.toBeNull();
    expect(screen.queryByRole('link', { name: 'Pending approvals' })).toBeNull();
    const reads = calls.filter((call) => call.url.pathname.endsWith('/approval-inbox'));
    expect(reads.every((call) => call.url.searchParams.get('decidable') === 'true')).toBe(true);
  });

  it('the workflow goes to ?kind= beside the tab; a row opens its approval page with My work as the way back', async () => {
    stubMyWork({ approvals: [approvalItem()] });
    renderMyWork('/my-queue?tab=approve');
    await screen.findByText('Extruder HDPE');
    fireEvent.change(screen.getByRole('combobox', { name: 'Workflow' }), { target: { value: 'profile' } });
    await waitFor(() => expect(where.current).toBe('/my-queue?tab=approve&kind=profile'));
    fireEvent.click(await screen.findByText('Extruder HDPE'));
    await waitFor(() => expect(where.current).toMatch(/^\/approvals\/profile\/[^?]+\?back=%2Fmy-queue%3Ftab%3Dapprove%26kind%3Dprofile$/));
  });

  it('nothing to decide: the list’s own words', async () => {
    stubMyWork({ approvals: [] });
    renderMyWork('/my-queue?tab=approve');
    expect(await screen.findByText('Nothing waits for your decision.')).toBeInTheDocument();
  });
});

describe('page 36: RCA actions (rulings 12–15, 17)', () => {
  it('the band holds the unlabelled Status; a choice goes to the URL and the request', async () => {
    const calls = stubMyWork();
    renderMyWork('/my-queue?tab=rca-actions');
    const band = screen.getByRole('group', { name: 'Action filters' });
    const status = within(band).getByRole('combobox', { name: 'Status' });
    expect(status).toHaveDisplayValue('To do (open or in progress)');
    for (const label of document.querySelectorAll('label')) if (label.textContent === 'Status') expect(label).toHaveClass('sr-only');
    fireEvent.change(status, { target: { value: 'done' } });
    expect(where.current).toBe('/my-queue?tab=rca-actions&status=done');
    await waitFor(() => expect(actionRequest(calls)?.url.searchParams.getAll('status')).toEqual(['done']));
    expect(actionRequest(calls)?.url.searchParams.get('mine')).toBe('true');
  });

  it('?status=all reads All', () => {
    stubMyWork();
    renderMyWork('/my-queue?tab=rca-actions&status=all');
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveDisplayValue('All');
  });

  it('the card: no Owner column, "All my RCA actions ↗" before the help, the help on My work', async () => {
    stubMyWork();
    renderMyWork('/my-queue?tab=rca-actions');
    await screen.findByText('Replace screen changer seals with the high-temperature grade');
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Action', 'Investigation', 'Due', 'Status']);
    const region = screen.getByRole('region', { name: 'My RCA actions' });
    const link = within(region).getByRole('link', { name: 'All my RCA actions' });
    expect(link).toHaveAttribute('href', '/rca?tab=actions&mine=true&status=all');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    const help = within(region).getByRole('button', { name: 'About this card: My RCA actions' });
    expect(link.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByTestId('all-rca-actions-link')).toBeNull();
    fireEvent.click(help);
    const dialog = screen.getByRole('dialog', { name: 'About my RCA actions' });
    expect(within(dialog).getByText('My work')).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Where a row leads');
  });

  it('empty: the list\'s own words, never the dates text', async () => {
    stubMyWork({ actions: [] });
    renderMyWork('/my-queue?tab=rca-actions');
    expect(await screen.findByText('No open RCA actions.')).toBeInTheDocument();
    expect(screen.queryByText('No data for these dates')).toBeNull();
    expect(screen.queryByText('Try other dates or units')).toBeNull();
  });

  it('empty with Done: "No done RCA actions."', async () => {
    stubMyWork({ actions: [] });
    renderMyWork('/my-queue?tab=rca-actions&status=done');
    expect(await screen.findByText('No done RCA actions.')).toBeInTheDocument();
  });
});

describe('page 36: Tasks (rulings 16, 17)', () => {
  it('the card "My open tasks" with "All my tasks ↗" and its help', async () => {
    stubMyWork();
    renderMyWork('/my-queue?tab=tasks');
    const region = screen.getByRole('region', { name: 'My open tasks' });
    expect(region).toHaveAttribute('data-testid', 'my-work-tasks');
    expect(within(region).getByRole('heading', { level: 2, name: 'My open tasks' })).not.toHaveClass('sr-only');
    const link = within(region).getByRole('link', { name: 'All my tasks' });
    expect(link).toHaveAttribute('href', '/tasks?mine=1');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(region).getByRole('button', { name: 'About this card: My open tasks' })).toBeInTheDocument();
    await screen.findByText('Replace seal');
  });

  it('empty: the list\'s own words, never the dates text', async () => {
    stubMyWork({ tasks: [] });
    renderMyWork('/my-queue?tab=tasks');
    expect(await screen.findByText('No open or in-progress task is assigned to you.')).toBeInTheDocument();
    expect(screen.queryByText('No data for these dates')).toBeNull();
  });
});
