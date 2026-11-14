import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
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

describe('page 36: header, tabs and foot strip (rulings 1–3)', () => {
  it('the eyebrow "Daily operations" above the title', () => {
    stubMyWork();
    renderMyWork();
    const header = screen.getByRole('heading', { level: 1, name: 'My work' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Daily operations')).toBeInTheDocument();
  });

  it('the shared tab row as links; the current one marked; no tablist', () => {
    stubMyWork();
    renderMyWork();
    expect(tab('Periods')).toHaveAttribute('href', '/my-queue');
    expect(tab('RCA actions')).toHaveAttribute('href', '/my-queue?tab=rca-actions');
    expect(tab('Tasks')).toHaveAttribute('href', '/my-queue?tab=tasks');
    expect(tab('Periods')).toHaveAttribute('aria-current', 'page');
    expect(tab('Tasks')).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('my-work-tab-tasks')).toBe(tab('Tasks'));
    expect(screen.queryByRole('tablist')).toBeNull();
    fireEvent.click(tab('Tasks') as HTMLElement);
    expect(where.current).toBe('/my-queue?tab=tasks');
    expect(tab('Tasks')).toHaveAttribute('aria-current', 'page');
  });

  it.each([
    ['/my-queue', 'Next: RCA actions →'],
    ['/my-queue?tab=rca-actions', 'Next: Tasks →'],
  ])('the foot strip at %s reads "%s"', (entry, label) => {
    stubMyWork();
    renderMyWork(entry);
    expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
  });

  it('no foot strip link on Tasks, the last tab', () => {
    stubMyWork();
    renderMyWork('/my-queue?tab=tasks');
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });
});

describe('page 36: the first tab by role (Ask 1, ruling 19)', () => {
  it.each(['reliability_engineer', 'quality_approver'])('%s opens on RCA actions, Periods one link away', (role) => {
    actAs(role);
    stubMyWork();
    renderMyWork();
    expect(tab('RCA actions')).toHaveAttribute('aria-current', 'page');
    expect(tab('RCA actions')).toHaveAttribute('href', '/my-queue');
    expect(tab('Periods')).toHaveAttribute('href', '/my-queue?tab=periods');
  });

  it('UI review 36.3 (Ask 1 (b)): a reader without a period role reads RCA actions · Periods · Tasks, and the foot strip follows', () => {
    actAs('reliability_engineer', 'farid');
    stubMyWork();
    const first = renderMyWork();
    expect(within(tabRow()).getAllByRole('link').map((link) => link.textContent)).toEqual(['RCA actions', 'Periods', 'Tasks']);
    expect(screen.getByRole('link', { name: 'Next: Periods →' })).toHaveAttribute('href', '/my-queue?tab=periods');
    first.unmount();
    stubMyWork();
    renderMyWork('/my-queue?tab=periods');
    expect(screen.getByRole('link', { name: 'Next: Tasks →' })).toHaveAttribute('href', '/my-queue?tab=tasks');
  });

  it.each(['production_accountant', 'production_engineer'])('%s opens on Periods', (role) => {
    actAs(role);
    stubMyWork();
    renderMyWork();
    expect(tab('Periods')).toHaveAttribute('aria-current', 'page');
  });

  it('an operator: no Periods, RCA actions first, then "Next: Tasks →"', () => {
    actAs('operator', 'omid');
    stubMyWork();
    renderMyWork();
    expect(tab('Periods')).toBeNull();
    expect(tab('RCA actions')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Next: Tasks →' })).toHaveAttribute('href', '/my-queue?tab=tasks');
  });

  it('an explicit ?tab=periods wins', () => {
    actAs('reliability_engineer');
    stubMyWork();
    renderMyWork('/my-queue?tab=periods');
    expect(tab('Periods')).toHaveAttribute('aria-current', 'page');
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
