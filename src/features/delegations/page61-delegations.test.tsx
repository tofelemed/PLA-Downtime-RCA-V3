import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ADMINISTRATION_ROUTES } from '@/app/routes/administration';
import { RouteCapabilityGate } from '@/app/routes/route-capability-gate';
import { withMenuGates } from '@/app/routes/route-gates';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';
import { renderAt, where } from '@/features/users/page60-test-world';
import { actAs } from '@/test/acting-user';
import type { V2Call } from '@/test/v2-fetch';
import { ENDED, IN_FORCE, IN_FORCE_NOW, stubDelegations } from './page61-test-fixtures';
import { DelegationsPage } from './delegations-page';
import { delegationsDescription } from './delegations-description';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'UTC', source: 'tenant', loading: false }) }));

let calls: V2Call[];
const show = (entry = '/delegations', embedded = false) => renderAt(<DelegationsPage embedded={embedded} />, entry, '/delegations');
const rowOf = async (text: string) => (await screen.findByText(text)).closest('tr') as HTMLElement;
const listCalls = () => calls.filter((call) => call.method === 'GET' && call.url.pathname.endsWith('/role-delegations'));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(IN_FORCE_NOW));
  actAs('manager_approver', 'reza');
  calls = stubDelegations();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  actAs('SuperAdmin', 'user-1');
});

describe('page 61: Approval delegations', () => {
  it('header: eyebrow "Administration" above the h1; embedded (User management tab) no h1', async () => {
    show();
    const header = (await screen.findByRole('heading', { level: 1, name: 'Approval delegations' })).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
  });

  it('embedded as the Delegations tab it has no header of its own', async () => {
    show('/delegations', true);
    expect(await screen.findByRole('heading', { name: 'Delegations', level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('filter: "Show" (In force · All delegations) in the card head after the title, kept in the URL; no band', async () => {
    show();
    const card = (await screen.findByRole('heading', { name: 'Delegations', level: 2 })).closest('section') as HTMLElement;
    const filter = within(within(card).getByTestId('section-filters')).getByRole('combobox', { name: 'Show' });
    expect(filter).toHaveDisplayValue('In force');
    expect(screen.queryByRole('group', { name: 'Delegations scope' })).toBeNull();
    fireEvent.change(filter, { target: { value: 'all' } });
    await waitFor(() => expect(where.current).toBe('/delegations?show=all'));
    await waitFor(() => expect(listCalls().at(-1)?.url.searchParams.get('state')).toBe('all'));
  });

  it('opening ?show=all asks for every delegation', async () => {
    show('/delegations?show=all');
    await screen.findByRole('heading', { name: 'Delegations', level: 2 });
    await waitFor(() => expect(listCalls()[0]?.url.searchParams.get('state')).toBe('all'));
    expect(listCalls()[0]?.url.searchParams.get('limit')).toBe('20');
  });

  it('card: "Delegations", no count, New delegation (small, primary) and the "?" with the hard rules only', async () => {
    show();
    const card = (await screen.findByRole('heading', { name: 'Delegations', level: 2 })).closest('section') as HTMLElement;
    const create = within(card).getByTestId('delegation-new');
    expect(create).toHaveAccessibleName('New delegation');
    expect(create).toHaveClass('h-7', 'bg-primary');
    // the add glyph, as on the section's other create buttons (UI review 61.3)
    expect(create.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    const help = within(within(card).getByTestId('section-head-end')).getByRole('button', { name: /^About this card/ });
    expect(help).toHaveAccessibleName('About this card: Delegations');
    fireEvent.click(help);
    const dialog = await screen.findByRole('dialog', { name: 'About approval delegations' });
    expect(dialog).toHaveTextContent('At most 90 days');
    expect(dialog).toHaveTextContent('cannot be passed on');
    expect(dialog).toHaveTextContent('Separation of duties applies to the delegate');
    expect(dialog).toHaveTextContent('as delegate of');
    expect(dialog).not.toHaveTextContent(delegationsDescription(false));
    expect(dialog).not.toHaveTextContent('As SuperAdmin');
  });

  it('a SuperAdmin reads the SuperAdmin sentence in the help', async () => {
    actAs('SuperAdmin', 'user-1');
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'About this card: Delegations' }));
    expect(await screen.findByRole('dialog', { name: 'About approval delegations' })).toHaveTextContent('As SuperAdmin you may complete every stage personally.');
  });

  it('wide rows: the unit by name, the short range, In force from the server mark, the others neutral', async () => {
    show('/delegations?show=all');
    const row = await rowOf(IN_FORCE.reason);
    expect(within(row).getByText('unit100')).toBeInTheDocument();
    expect(row).toHaveTextContent('12 Nov 02:30 – 26 Nov 02:30');
    expect(within(row).getByTestId('in-force')).toHaveAttribute('data-tone', 'success');
    for (const [reason, word] of [['Training week', 'Planned'], [ENDED.reason, 'Ended'], ['Conference', 'Revoked']]) {
      const badge = within(await rowOf(reason)).getByText(word).closest('[data-tone]');
      expect(badge, word).toHaveAttribute('data-tone', 'neutral');
    }
  });

  it('who recorded it, and who revoked it, when and why (Ask 61.1): on the reason\'s hover, one value per cell', async () => {
    show('/delegations?show=all');
    expect(await rowOf(IN_FORCE.reason)).toHaveTextContent(/Recorded by Jonas Weber · 11 Nov 09:12/);
    // the plant date form may use no-break spaces
    expect((await screen.findByText(IN_FORCE.reason)).getAttribute('title')?.replace(/\s+/g, ' ')).toMatch(/^Recorded by Jonas Weber · 11 Nov 09:12/);
    const revoked = await rowOf('Conference');
    await waitFor(() => expect(revoked).toHaveTextContent(/Revoked by Reza · 13 Nov 10:42: Back early/));
  });

  it('phone rows: one stacked column with the parties, where and when, the reason and Revoke…', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    actAs('manager_approver', 'jonas');
    show();
    const rows = await screen.findAllByTestId('delegation-stacked-row');
    const row = rows.find((cell) => cell.textContent?.includes(IN_FORCE.reason)) as HTMLElement;
    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
    expect(row).toHaveTextContent('Jonas Weber → Fatima Haddad');
    expect(row).toHaveTextContent('unit100 · 12 Nov 02:30 – 26 Nov 02:30');
    expect(row).toHaveTextContent(IN_FORCE.reason);
    expect(within(row.closest('tr') as HTMLElement).getByRole('button', { name: 'Revoke…' })).toBeInTheDocument();
  });

  it('revoke: a reason is required and sent; never offered on an ended or revoked row', async () => {
    actAs('manager_approver', 'jonas');
    show('/delegations?show=all');
    expect(within(await rowOf(ENDED.reason)).queryByTestId('delegation-revoke')).toBeNull();
    expect(within(await rowOf('Conference')).queryByTestId('delegation-revoke')).toBeNull();
    fireEvent.click(within(await rowOf(IN_FORCE.reason)).getByTestId('delegation-revoke'));
    const confirm = await screen.findByRole('alertdialog', { name: 'End this delegation now?' });
    expect(within(confirm).getByRole('button', { name: 'Revoke delegation' })).toBeDisabled();
    expect(confirm).toHaveTextContent('Enter the reason.');
    const reason = within(confirm).getByLabelText('Reason');
    expect(reason).toHaveClass('h-8');
    fireEvent.change(reason, { target: { value: 'Back early' } });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Revoke delegation' }));
    await waitFor(() => expect(calls.find((call) => call.url.pathname.endsWith('/revoke'))?.body).toEqual({ reason: 'Back early' }));
  });

  it('another reader gets no Revoke…', async () => {
    actAs('production_accountant', 'sara');
    show();
    expect(within(await rowOf(IN_FORCE.reason)).queryByTestId('delegation-revoke')).toBeNull();
  });

  it('pager: a next cursor shows the shared pager; Next asks for that cursor', async () => {
    calls = stubDelegations({ pages: { '': { items: [IN_FORCE], next: 'c2' }, c2: { items: [ENDED], next: null } } });
    show();
    await rowOf(IN_FORCE.reason);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(listCalls().some((call) => call.url.searchParams.get('cursor') === 'c2')).toBe(true));
  });

  it('refusal: an engineer is refused under "Administration", titled "Approval delegations"', () => {
    actAs('production_engineer', 'leila');
    const route = withMenuGates(ADMINISTRATION_ROUTES).find((entry) => entry.path === '/delegations');
    render(
      <MemoryRouter>
        <RouteCapabilityGate requires={route?.requires} title={route?.gateTitle} eyebrow={route?.gateEyebrow}>
          <p>Delegations</p>
        </RouteCapabilityGate>
      </MemoryRouter>,
    );
    const header = screen.getByRole('heading', { level: 1, name: 'Approval delegations' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(screen.queryByText('Delegations')).toBeNull();
  });
});
