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

describe('page 18: Actions tab (rulings 4, 15, 16, 19)', () => {
  it('a one-line band: Unit, Status, Mine and Overdue, with New investigation at its end', async () => {
    stubList();
    renderList('/rca?tab=actions');
    const band = screen.getByRole('group', { name: 'Action filters' });
    expect(band).toHaveAttribute('data-testid', 'action-filters');
    expect(within(band).getAllByRole('combobox')).toHaveLength(2);
    expect(within(band).getByRole('combobox', { name: 'Unit' })).toHaveDisplayValue('All units');
    expect(within(band).getByRole('combobox', { name: 'Status' })).toHaveDisplayValue('All statuses');
    expect(within(band).getByRole('checkbox', { name: 'Mine' })).toBeChecked();
    expect(within(band).getByRole('checkbox', { name: 'Overdue' })).not.toBeChecked();
    expect(within(band).getByTestId('new-case')).toBeInTheDocument();
    expect(screen.queryByTestId('case-summary')).toBeNull();
    await screen.findByText('Replace screen changer seals with the high-temperature grade');
  });

  it('one status tone map: open is neutral; Overdue is a warning badge; a row opens its actions', async () => {
    stubList();
    renderList('/rca?tab=actions');
    const open = (await screen.findByText('Add a pressure trend alarm at 180 bar')).closest('tr') as HTMLElement;
    expect(within(open).getByText('Open')).toHaveAttribute('data-tone', 'neutral');
    const late = screen.getByText('Replace screen changer seals with the high-temperature grade').closest('tr') as HTMLElement;
    expect(within(late).getByText('In progress')).toHaveAttribute('data-tone', 'info');
    expect(within(late).getByTestId('action-overdue')).toHaveAttribute('data-tone', 'warning');
    expect(within(late).getByText('10 Nov')).toBeInTheDocument();
    fireEvent.click(late);
    expect(where.current).toBe(`/rca/${REVIEW_ID}/actions`);
  });

  it('owner D22 (page 39 Ask 4): the Effectiveness pending chip filters the server list and lives in the URL', async () => {
    const calls = stubList();
    renderList('/rca?tab=actions&mine=false&effectiveness=pending');
    const band = screen.getByRole('group', { name: 'Action filters' });
    const chip = within(band).getByRole('checkbox', { name: 'Effectiveness pending' });
    expect(chip).toBeChecked();
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/rca-actions') && call.url.searchParams.get('effectiveness') === 'pending')).toBe(true));
    fireEvent.click(chip);
    await waitFor(() => expect(where.current).not.toContain('effectiveness'));
    fireEvent.click(within(band).getByRole('checkbox', { name: 'Effectiveness pending' }));
    await waitFor(() => expect(where.current).toContain('effectiveness=pending'));
  });

  it('one help button, and the foot strip hands on to Recommended', async () => {
    stubList();
    renderList('/rca?tab=actions');
    expect(screen.getByRole('link', { name: 'Next: Recommended →' })).toHaveAttribute('href', '/rca?tab=recommended');
    const card = screen.getByRole('region', { name: 'Actions' });
    fireEvent.click(within(card).getByRole('button', { name: 'About this card: Actions' }));
    expect(await screen.findByRole('dialog', { name: 'About actions' })).toHaveTextContent('earliest due date first');
  });

  it('on a phone the band folds into one button and the rows stack', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubList();
    renderList('/rca?tab=actions');
    expect(screen.getByTestId('band-summary')).toHaveTextContent('Mine · All units · All statuses');
    const row = (await screen.findByText('Replace screen changer seals with the high-temperature grade')).closest('tr') as HTMLElement;
    expect(row).toHaveTextContent('Due 10 Nov');
    expect(row).toHaveTextContent('Owner Leila');
    expect(within(row).getByRole('link', { name: 'Screen changer pressure spikes' })).toHaveAttribute('href', `/rca/${REVIEW_ID}/actions#action-a1`);
    expect(tooWide(screen.getByRole('region', { name: 'Actions' }))).toEqual([]);
  });
});

describe('page 18: Recommended tab (rulings 5, 17)', () => {
  it('the unit goes to the URL with the tab, and the queue asks for it', async () => {
    const calls = stubList();
    renderList('/rca?tab=recommended');
    const band = screen.getByRole('group', { name: 'Recommendation filters' });
    expect(band).toHaveAttribute('data-testid', 'recommendation-filters');
    const unit = within(band).getByRole('combobox', { name: 'Unit' });
    await waitFor(() => expect(within(unit).getAllByRole('option')).toHaveLength(3));
    fireEvent.change(unit, { target: { value: 'u1' } });
    expect(where.current).toBe('/rca?tab=recommended&unitId=u1');
    await waitFor(() => expect(queueRequests(calls).some((call) => call.url.searchParams.get('unitId') === 'u1')).toBe(true));
  });

  it('opened with a unit, the queue asks for that unit', async () => {
    const calls = stubList();
    renderList('/rca?tab=recommended&unitId=u1');
    await waitFor(() => expect(queueRequests(calls).length).toBeGreaterThan(0));
    expect(queueRequests(calls).every((call) => call.url.searchParams.get('unitId') === 'u1')).toBe(true);
  });

  it('a writer decides in the last column, headed "Decide" for screen readers', async () => {
    stubList();
    renderList('/rca?tab=recommended');
    expect(await screen.findByRole('link', { name: 'Create investigation' })).toHaveAttribute('href', '/rca/new?eventId=e1');
    expect(screen.getByRole('link', { name: 'Open investigation' })).toHaveAttribute('href', `/rca/${CLOSED_ID}#rca-workflow`);
    const header = screen.getByRole('columnheader', { name: 'Decide' });
    expect(header.querySelector('.sr-only')).toHaveTextContent('Decide');
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).toBeNull();
  });

  it('a reader gets no Decide column and no dash rows', async () => {
    actAs('production_accountant');
    stubList();
    renderList('/rca?tab=recommended');
    await screen.findAllByTestId('recommendation-event');
    expect(screen.queryByRole('columnheader', { name: 'Decide' })).toBeNull();
    expect(within(screen.getByTestId('recommendation-queue')).queryByText('—')).toBeNull();
    expect(screen.queryByTestId('new-case')).toBeNull();
  });

  it('one help button; no foot strip on the last tab', async () => {
    stubList();
    renderList('/rca?tab=recommended');
    const card = screen.getByRole('region', { name: 'Recommended investigations' });
    expect(within(card).getByRole('button', { name: 'About this card: Recommended investigations' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
    await screen.findAllByTestId('recommendation-event');
  });
});

describe('page 18: the operator screen (ruling 21)', () => {
  it('eyebrow and title, a band with the status, one card with its help, no Owner column', async () => {
    actAs('operator', 'omid');
    stubList();
    renderList('/rca');
    const header = screen.getByRole('heading', { level: 1, name: 'My RCA actions' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Asset reliability')).toBeInTheDocument();
    expect(within(header).queryByText(/Corrective and preventive actions/)).toBeNull();
    const band = screen.getByRole('group', { name: 'Action filters' });
    const status = within(band).getByTestId('owner-action-status');
    expect(status.tagName).toBe('SELECT');
    expect(status).toHaveDisplayValue('To do (open or in progress)');
    expect(screen.getByRole('button', { name: 'About this card: My RCA actions' })).toBeInTheDocument();
    await screen.findByText('Replace screen changer seals with the high-temperature grade');
    expect(screen.queryByRole('columnheader', { name: 'Owner' })).toBeNull();
    expect(screen.getByTestId('rca-owner-actions')).toBeInTheDocument();
  });
});

describe('page 18: roles (ruling 25)', () => {
  it.each(['reliability_engineer', 'manager_approver'])('%s sees New investigation and Decide', async (role) => {
    actAs(role);
    stubList();
    renderList('/rca?tab=recommended');
    expect(screen.getByTestId('new-case')).toBeInTheDocument();
    expect(await screen.findByRole('columnheader', { name: 'Decide' })).toBeInTheDocument();
  });

  it('a viewer gets the read-only hint inside the page; a production engineer neither hint nor button', () => {
    actAs('viewer');
    stubList();
    const { unmount } = renderList('/rca');
    expect(within(screen.getByTestId('rca-v2')).getByTestId('read-only-hint')).toBeInTheDocument();
    expect(screen.queryByTestId('new-case')).toBeNull();
    unmount();
    actAs('production_engineer');
    renderList('/rca');
    expect(screen.queryByTestId('read-only-hint')).toBeNull();
    expect(screen.queryByTestId('new-case')).toBeNull();
  });
});
