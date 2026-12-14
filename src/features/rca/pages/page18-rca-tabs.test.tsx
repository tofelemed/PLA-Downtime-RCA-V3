import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import type { V2Call } from '@/test/v2-fetch';
import { CLOSED_ID, NOW, REVIEW_ID } from './page18-test-fixtures';
import { renderList, stubList, tooWide, viewportMatcher, where } from './page18-test-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const queueRequests = (calls: V2Call[]) => calls.filter((call) => call.url.pathname.endsWith('/rca-recommendations') && !call.url.searchParams.has('trigger'));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('SuperAdmin', 'admin');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('P03 D1: Actions tab', () => {
  it('one "Actions" card whose head holds Unit, Status, Mine, Overdue and Effectiveness pending; New investigation stays in the header', async () => {
    stubList();
    renderList('/rca?tab=actions');
    const card = screen.getByRole('region', { name: 'Actions' });
    const filters = within(card).getByRole('group', { name: 'Action filters' });
    expect(within(card).getByTestId('section-filters')).toContainElement(filters);
    expect(within(filters).getAllByRole('combobox')).toHaveLength(2);
    expect(within(filters).getByRole('combobox', { name: 'Unit' })).toHaveDisplayValue('All units');
    expect(within(filters).getByRole('combobox', { name: 'Status' })).toHaveDisplayValue('All statuses');
    expect(within(filters).getByRole('checkbox', { name: 'Mine' })).toBeChecked();
    expect(within(filters).getByRole('checkbox', { name: 'Overdue' })).not.toBeChecked();
    expect(within(filters).getByRole('checkbox', { name: 'Effectiveness pending' })).not.toBeChecked();
    expect(within(card).queryByTestId('new-case')).toBeNull();
    expect(screen.getByTestId('new-case')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
    await screen.findByText('Replace screen changer seals with the high-temperature grade');
  });

  it('one status tone map: open is neutral; Overdue is a warning badge; a row opens the action page', async () => {
    stubList();
    renderList('/rca?tab=actions');
    const open = (await screen.findByText('Add a pressure trend alarm at 180 bar')).closest('tr') as HTMLElement;
    expect(within(open).getByText('Open')).toHaveAttribute('data-tone', 'neutral');
    const late = screen.getByText('Replace screen changer seals with the high-temperature grade').closest('tr') as HTMLElement;
    expect(within(late).getByText('In progress')).toHaveAttribute('data-tone', 'info');
    expect(within(late).getByTestId('action-overdue')).toHaveAttribute('data-tone', 'warning');
    fireEvent.click(late);
    expect(where.current).toBe(`/rca/${REVIEW_ID}/actions/a1`);
  });

  it('the Overdue actions and Effectiveness pending drills land on their filters, everyone\'s actions', async () => {
    const calls = stubList();
    const { unmount } = renderList('/rca?tab=actions&mine=false&overdue=true');
    const filters = () => screen.getByRole('group', { name: 'Action filters' });
    expect(within(filters()).getByRole('checkbox', { name: 'Overdue' })).toBeChecked();
    expect(within(filters()).getByRole('checkbox', { name: 'Mine' })).not.toBeChecked();
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/rca-actions') && call.url.searchParams.get('overdue') === 'true')).toBe(true));
    unmount();
    const pending = stubList();
    renderList('/rca?tab=actions&mine=false&effectiveness=pending');
    const chip = within(filters()).getByRole('checkbox', { name: 'Effectiveness pending' });
    expect(chip).toBeChecked();
    await waitFor(() => expect(pending.some((call) => call.url.pathname.endsWith('/rca-actions') && call.url.searchParams.get('effectiveness') === 'pending')).toBe(true));
    fireEvent.click(chip);
    await waitFor(() => expect(where.current).not.toContain('effectiveness'));
  });

  it('on a phone the rows stack and nothing is wider than the screen', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubList();
    renderList('/rca?tab=actions');
    const row = (await screen.findByText('Replace screen changer seals with the high-temperature grade')).closest('tr') as HTMLElement;
    expect(row).toHaveTextContent('Due 10 Nov');
    expect(row).toHaveTextContent('Owner Leila');
    expect(tooWide(screen.getByRole('region', { name: 'Actions' }))).toEqual([]);
  });
});

describe('P03 D15: Recommended tab', () => {
  it('Unit and Trigger in the card head; the unit goes to the URL with the tab, and the queue asks for it', async () => {
    const calls = stubList();
    renderList('/rca?tab=recommended');
    const card = screen.getByRole('region', { name: 'Recommended investigations' });
    const filters = within(card).getByRole('group', { name: 'Recommendation filters' });
    expect(filters).toHaveAttribute('data-testid', 'recommendation-filters');
    expect(within(filters).getByRole('combobox', { name: 'Trigger' })).toHaveDisplayValue('All triggers');
    const unit = within(filters).getByRole('combobox', { name: 'Unit' });
    await waitFor(() => expect(within(unit).getAllByRole('option')).toHaveLength(3));
    fireEvent.change(unit, { target: { value: 'u1' } });
    expect(where.current).toBe('/rca?tab=recommended&unitId=u1');
    await waitFor(() => expect(queueRequests(calls).some((call) => call.url.searchParams.get('unitId') === 'u1')).toBe(true));
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('a trigger goes to the URL and the server filters on it', async () => {
    const calls = stubList();
    renderList('/rca?tab=recommended');
    fireEvent.change(screen.getByRole('combobox', { name: 'Trigger' }), { target: { value: 'duration' } });
    expect(where.current).toBe('/rca?tab=recommended&trigger=duration');
    const recs = () => calls.filter((call) => call.url.pathname.endsWith('/rca-recommendations') && call.url.searchParams.get('state') === 'open');
    await waitFor(() => expect(recs().some((call) => call.url.searchParams.get('trigger') === 'duration')).toBe(true));
  });

  it('opened with a unit, the queue asks for that unit', async () => {
    const calls = stubList();
    renderList('/rca?tab=recommended&unitId=u1');
    await waitFor(() => expect(queueRequests(calls).length).toBeGreaterThan(0));
    expect(queueRequests(calls).every((call) => call.url.searchParams.get('unitId') === 'u1')).toBe(true);
  });

  it('Why recommended is three columns, Trigger · Figure · Policy, one value each; no code on screen (D13)', async () => {
    stubList();
    renderList('/rca?tab=recommended');
    const queue = await screen.findByTestId('recommendation-queue');
    await within(queue).findAllByTestId('recommendation-event');
    const heads = within(queue).getAllByRole('columnheader').map((th) => th.textContent);
    expect(heads).toEqual(['Event', 'Reason', 'Asset', 'Start', 'Trigger', 'Figure', 'Policy', 'Recommended on', 'Decide']);
    const duration = within(queue).getAllByRole('row')[1] as HTMLElement;
    expect(within(duration).getByText('Provisional')).toBeInTheDocument();
    expect(within(duration).getByText('v1')).toBeInTheDocument();
    expect(queue).not.toHaveTextContent('rc1');
  });

  it('the whole row opens the event; the row buttons do not', async () => {
    stubList();
    renderList('/rca?tab=recommended');
    const create = await screen.findByRole('link', { name: 'Create investigation' });
    expect(create).toHaveAttribute('href', '/rca/new?eventId=e1');
    expect(screen.getByRole('link', { name: 'Link to existing' })).toHaveAttribute('href', '/rca/new?eventId=e1&mode=existing');
    const row = create.closest('tr') as HTMLElement;
    fireEvent.click(within(row).getByText('Gearbox failure'));
    expect(where.current).toBe('/events/e1');
  });

  it('a writer decides in the last column with grey buttons, headed "Decide" for screen readers', async () => {
    stubList();
    renderList('/rca?tab=recommended');
    const create = await screen.findByRole('link', { name: 'Create investigation' });
    expect(create).toHaveClass('bg-surface-raised');
    expect(create).not.toHaveClass('bg-primary');
    expect(screen.getByRole('link', { name: 'Open investigation' })).toHaveAttribute('href', `/rca/${CLOSED_ID}#rca-workflow`);
    const header = screen.getByRole('columnheader', { name: 'Decide' });
    expect(header.querySelector('.sr-only')).toHaveTextContent('Decide');
  });

  it('a reader gets no Decide column', async () => {
    actAs('production_accountant');
    stubList();
    renderList('/rca?tab=recommended');
    await screen.findAllByTestId('recommendation-event');
    expect(screen.queryByRole('columnheader', { name: 'Decide' })).toBeNull();
    expect(screen.getByTestId('new-case')).toBeDisabled();
  });
});

describe('page 18: the operator screen (ruling 21)', () => {
  it('eyebrow and title, a band with the status, one card with its help, no Owner column', async () => {
    actAs('operator', 'omid');
    stubList();
    renderList('/rca');
    const header = screen.getByRole('heading', { level: 1, name: 'My RCA actions' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Reliability')).toBeInTheDocument();
    expect(within(header).queryByText(/Corrective and preventive actions/)).toBeNull();
    const status = within(screen.getByRole('region', { name: 'My RCA actions' })).getByTestId('owner-action-status');
    expect(status.tagName).toBe('SELECT');
    expect(status).toHaveDisplayValue('To do (open or in progress)');
    expect(screen.queryByRole('button', { name: 'About this card: My RCA actions' })).toBeNull();
    await screen.findByText('Replace screen changer seals with the high-temperature grade');
    expect(screen.queryByRole('columnheader', { name: 'Owner' })).toBeNull();
    expect(screen.getByTestId('rca-owner-actions')).toBeInTheDocument();
  });
});

describe('page 18: roles (ruling 25)', () => {
  it.each(['reliability_engineer', 'manager_approver'])('%s sees New investigation open and Decide', async (role) => {
    actAs(role);
    stubList();
    renderList('/rca?tab=recommended');
    expect(screen.getByTestId('new-case')).toHaveAttribute('href', '/rca/new');
    expect(await screen.findByRole('columnheader', { name: 'Decide' })).toBeInTheDocument();
  });

  it('a viewer and a production engineer see New investigation closed, with the reason', () => {
    for (const role of ['viewer', 'production_engineer']) {
      actAs(role);
      stubList();
      const { unmount } = renderList('/rca');
      const button = screen.getByRole('button', { name: 'New investigation' });
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription('Only reliability engineers and manager approvers open investigations.');
      unmount();
    }
  });
});
