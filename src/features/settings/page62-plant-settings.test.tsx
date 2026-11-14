import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { PROTECTED_ROUTES } from '@/app/routes';
import { CrumbReachFromRoutes } from '@/app/routes/crumb-reach-from-routes';
import { PROPOSED, stubAdmin, VERSIONS, type AdminWorld } from '@/features/admin/page62-test-fixtures';
import { renderAt } from '@/features/users/page60-test-world';
import { actAs } from '@/test/acting-user';
import type { V2Call } from '@/test/v2-fetch';
import { DISPLAY_INFO } from './settings-help';
import { SettingsPage } from './settings-page';
import { READ_ONLY_REASON } from './week-start-choices';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'site', loading: false }) }));

let calls: V2Call[];

function show(role: string, id = 'user-1', world: AdminWorld = {}) {
  actAs(role, id);
  calls = stubAdmin(world);
  vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
  return renderAt(
    <CrumbReachFromRoutes routes={PROTECTED_ROUTES}>
      <SettingsPage embedded />
    </CrumbReachFromRoutes>,
    '/admin?tab=settings',
    '/admin',
  );
}
const card = async (title: string) => (await screen.findByRole('heading', { name: title })).closest('section') as HTMLElement;

afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

describe('page 62: Plant settings', () => {
  it('four cards, each with one help button; the display help holds the old ⓘ text', async () => {
    show('SuperAdmin');
    for (const title of ['Date and number display', 'Reporting week', 'Loss accounting', 'Plant']) {
      expect(within(await card(title)).getByRole('button', { name: `About this card: ${title}` })).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Date and number display' }));
    expect(await screen.findByRole('dialog', { name: 'About date and number display' })).toHaveTextContent(DISPLAY_INFO);
  });

  it('a disabled Save says "No change to save." until something changes', async () => {
    show('SuperAdmin');
    const display = await card('Date and number display');
    const save = await within(display).findByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();
    expect(within(display).getByText('No change to save.')).toBeInTheDocument();
    fireEvent.click(within(display).getByRole('radio', { name: /Persian \(Jalali/ }));
    await waitFor(() => expect(save).toBeEnabled());
    expect(within(display).queryByText('No change to save.')).toBeNull();
  });

  it('a production accountant reads display and week as text with a "Read only" badge; the reason only in the help', async () => {
    show('production_accountant', 'sara');
    const display = await card('Date and number display');
    expect(within(display).getByText('Read only')).toBeInTheDocument();
    expect(await within(display).findByTestId('calendar-settings-read-only')).toHaveTextContent('Gregorian');
    expect(within(await card('Reporting week')).getByText('Read only')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByText(READ_ONLY_REASON)).toBeNull();
    fireEvent.click(within(display).getByRole('button', { name: 'About this card: Date and number display' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent(READ_ONLY_REASON);
  });

  it('loss accounting: the facts of the version in force and since when; its help has the tolerance and the cross-check', async () => {
    show('SuperAdmin');
    const loss = await card('Loss accounting');
    const facts = await within(loss).findByTestId('loss-in-force');
    for (const text of ['Daily accounting from 00:00', 'Declared by the OT production loss event', 'OT planned figure', 'Version 2 · in force since 27 Oct 00:00']) expect(facts).toHaveTextContent(text);
    await waitFor(() => expect(facts).toHaveTextContent('HDPE Extruder 1'));
    await waitFor(() => expect(facts).toHaveTextContent('HDPE grade A'));
    fireEvent.click(within(loss).getByRole('button', { name: 'About this card: Loss accounting' }));
    const help = await screen.findByRole('dialog', { name: 'About loss accounting' });
    expect(help).toHaveTextContent('0.5 t in force');
    expect(help).toHaveTextContent('Stops cross-check');
  });

  it('a proposed version shows open with "Waiting for approval"; reza approves it', async () => {
    show('manager_approver', 'reza');
    const proposed = await within(await card('Loss accounting')).findByTestId('loss-proposed');
    expect(within(proposed).getByText('Waiting for approval').closest('[data-tone]')).toHaveAttribute('data-tone', 'warning');
    fireEvent.click(within(proposed).getByTestId('loss-approve'));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST' && call.url.pathname.endsWith(`/versions/${PROPOSED.id}/approve`))).toBe(true));
  });

  it('the drafter cannot approve her own version', async () => {
    show('production_accountant', 'mina');
    const proposed = await within(await card('Loss accounting')).findByTestId('loss-proposed');
    expect(within(proposed).getByTestId('loss-approve')).toBeDisabled();
  });

  it('Versions: In force success with its glyph, an older version neutral "Approved" with its start, who drafted and when', async () => {
    show('SuperAdmin');
    const loss = await card('Loss accounting');
    fireEvent.click(await within(loss).findByTestId('loss-versions-toggle'));
    const list = await within(loss).findByTestId('loss-versions');
    const rows = within(list).getAllByTestId('loss-version');
    expect(rows).toHaveLength(VERSIONS.length);
    const inForce = within(rows[1]).getByText('In force').closest('[data-tone]') as HTMLElement;
    expect(inForce).toHaveAttribute('data-tone', 'success');
    expect(inForce.querySelector('svg')).not.toBeNull();
    expect(within(rows[2]).getByText('Approved').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
    expect(rows[2]).toHaveTextContent('From 18 Oct 00:00');
    await waitFor(() => expect(rows[0]).toHaveTextContent('Drafted by Mina · 13 Nov 10:42'));
  });

  it('the plant: organization and code, "Not set" for a missing code, the link to Organizations & plants for administrators', async () => {
    show('SuperAdmin');
    const plant = await card('Plant');
    await waitFor(() => expect(plant).toHaveTextContent('Marun'));
    expect(plant).toHaveTextContent('HDPE-TRAIN');
    const link = within(plant).getByRole('link', { name: /Organizations & plants/ });
    expect(link).toHaveAttribute('href', '/setup/plants');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(await card('Loss accounting')).toHaveAttribute('id', 'loss-accounting');
  });

  it('a manager approver gets no link to Organizations & plants; a missing code reads "Not set"', async () => {
    show('manager_approver', 'reza', { plant: { id: 'tenant-a', name: 'HDPE-TRAIN', code: null, organizationName: 'Marun', calendarSystem: 'gregorian', digits: 'latin', weekStart: 'saturday' } });
    const plant = await card('Plant');
    await waitFor(() => expect(plant).toHaveTextContent('Not set'));
    expect(within(plant).queryByRole('link', { name: /Organizations & plants/ })).toBeNull();
  });
});
