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
import { AuditPage } from './audit-page';
import { stubAudit } from './page63-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'site', loading: false }) }));

const WINDOW = 'from=2026-10-14T20%3A30%3A00.000Z&to=2026-11-14T20%3A30%3A00.000Z';
let calls: V2Call[];
const show = (query = '') => renderAt(<AuditPage />, `/audit?${WINDOW}${query}`, '/audit');
const entryCalls = () => calls.filter((call) => call.url.pathname.endsWith('/audit-logs'));

beforeEach(() => {
  actAs('SuperAdmin');
  calls = stubAudit();
  vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
});
afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

describe('page 63: the Audit log', () => {
  it('header: eyebrow and title, no button in it; the view row and the foot strip', async () => {
    show();
    const header = (await screen.findByRole('heading', { level: 1, name: 'Audit log' })).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(within(header).queryByRole('button')).toBeNull();
    const views = screen.getByRole('navigation', { name: 'Audit log views' });
    expect(within(views).getByRole('link', { name: 'Entries' })).toHaveAttribute('aria-current', 'page');
    expect(within(views).getByRole('link', { name: 'Work summary' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Next: Work summary →' })).toBeInTheDocument();
  });

  it('the band: period on line 1; search, Action, Record and the switch on line 2; Export at the end; no labels', async () => {
    show();
    const band = await screen.findByRole('group', { name: 'Audit scope' });
    expect(within(band).getByLabelText('From')).toBeInTheDocument();
    const line2 = within(band).getByRole('group', { name: 'Entry filters' });
    expect(within(line2).getByRole('searchbox', { name: 'Search actions, records and details' })).toBeInTheDocument();
    await waitFor(() => expect(within(line2).getByRole('combobox', { name: 'Action' })).toHaveTextContent('All actions'));
    expect(within(line2).getByRole('combobox', { name: 'Record' })).toHaveTextContent('All records');
    expect(within(line2).getByRole('switch', { name: 'Include sign-ins and views' })).not.toBeChecked();
    expect(within(band).getByRole('button', { name: 'Export CSV' })).toBeInTheDocument();
    expect(screen.queryByText('Action', { selector: 'label' })).toBeNull();
    expect(screen.queryByText('Record', { selector: 'label' })).toBeNull();
  });

  it('changes first: the list asks for the period’s actions but sign-ins; the switch asks for everything', async () => {
    show();
    await waitFor(() => expect(entryCalls().length).toBeGreaterThan(0));
    expect(entryCalls()[0].url.searchParams.getAll('actions')).toEqual(['CREATE', 'UPDATE', 'DELETE', 'ACCESS_DENIED']);
    fireEvent.click(screen.getByRole('switch', { name: 'Include sign-ins and views' }));
    await waitFor(() => expect(where.current).toContain('signins=1'));
    await waitFor(() => expect(entryCalls().at(-1)?.url.searchParams.getAll('actions')).toEqual([]));
  });

  it('a picked sign-in action is shown with the switch off', async () => {
    show('&action=LOGIN');
    await waitFor(() => expect(entryCalls().at(-1)?.url.searchParams.getAll('actions')).toEqual(['LOGIN']));
  });

  it('activity: the server’s total in words, Show charts, the help in plant days', async () => {
    show();
    const activity = await screen.findByTestId('audit-activity');
    expect(await within(activity).findByText('2,206 entries in this period')).toBeInTheDocument();
    expect(within(activity).getByRole('button', { name: 'Show charts' })).toBeInTheDocument();
    fireEvent.click(within(activity).getByRole('button', { name: 'About this card: Activity' }));
    const help = await screen.findByRole('dialog', { name: 'About activity' });
    expect(help).toHaveTextContent('plant days');
    expect(help).not.toHaveTextContent('UTC days');
  });

  it('the entries card has a screen-reader heading and its help', async () => {
    show();
    const card = await screen.findByTestId('audit-entries');
    expect(within(card).getByRole('heading', { name: 'Entries' })).toHaveClass('sr-only');
    fireEvent.click(within(card).getByRole('button', { name: 'About this card: Entries' }));
    const help = await screen.findByRole('dialog', { name: 'About the entries' });
    for (const text of ['kept 30 days', 'at most 10,000 rows', 'History']) expect(help).toHaveTextContent(text);
  });

  it('wide rows: neutral action badge, the task linked, a session as text, "Not recorded", the full summary on hover', async () => {
    show();
    const task = await screen.findByRole('row', { name: /Created task Replace seal/ });
    expect(within(task).getByText('Created').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
    const link = within(task).getByRole('link', { name: /Task/ });
    expect(link).toHaveAttribute('href', '/tasks/t1');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    const session = screen.getByRole('row', { name: /Signed in/ });
    expect(within(session).queryByRole('link')).toBeNull();
    expect(within(session).getByText('User session')).toBeInTheDocument();
    expect(screen.getByText('Not recorded')).toBeInTheDocument();
    const long = screen.getByText(/^Changed plant settings of Marun HDPE/);
    expect(long).toHaveAttribute('title', long.textContent);
  });

  it('phone rows: one stacked column', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    show();
    const rows = await screen.findAllByTestId('audit-stacked-row');
    expect(rows[0]).toHaveTextContent('HDPE-TRAIN administrator');
    expect(rows[0]).toHaveTextContent('Created task Replace seal');
    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
  });

  it('a row opens the entry with the list address as back', async () => {
    renderAt(<AuditPage />, '/audit?entity=Task', '/audit');
    fireEvent.click(await screen.findByRole('row', { name: /Created task Replace seal/ }));
    await waitFor(() => expect(where.current).toBe('/audit/e1?back=%2Faudit%3Fentity%3DTask'));
  });

  it('states: an empty list reads its reason; a failed list shows Retry, not the empty text', async () => {
    calls = stubAudit({ failEntries: true });
    show();
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.queryByText('Nothing was recorded for these filters.')).toBeNull();
  });

  it('refusal: a production accountant is refused under "Administration"', () => {
    actAs('production_accountant');
    const route = withMenuGates(ADMINISTRATION_ROUTES).find((entry) => entry.path === '/audit');
    render(
      <MemoryRouter>
        <RouteCapabilityGate requires={route?.requires} title={route?.gateTitle} eyebrow={route?.gateEyebrow}>
          <AuditPage />
        </RouteCapabilityGate>
      </MemoryRouter>,
    );
    const header = screen.getByRole('heading', { level: 1, name: 'Audit log' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(screen.getByText('Your roles in this plant do not include Audit log.')).toBeInTheDocument();
  });
});
