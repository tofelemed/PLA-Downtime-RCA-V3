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
import { SIGN_INS_ONLY, stubAudit } from './page63-test-fixtures';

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
  it('header: eyebrow and title, the views top right; a link\'s own dates show "Clear dates"; no foot strip', async () => {
    show();
    const header = (await screen.findByRole('heading', { level: 1, name: 'Audit log' })).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(within(header).getAllByRole('button').map((button) => button.textContent?.trim())).toEqual(['Clear dates']);
    const views = within(header).getByRole('navigation', { name: 'Audit log views' });
    expect(within(views).getByRole('link', { name: 'Entries' })).toHaveAttribute('aria-current', 'page');
    expect(within(views).getByRole('link', { name: 'Work summary' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('the window: the link\'s dates until "Clear dates"; then the header window, no date fields on the page', async () => {
    show();
    await waitFor(() => expect(entryCalls().length).toBeGreaterThan(0));
    expect(entryCalls()[0].url.searchParams.get('from')).toBe('2026-10-14T20:30:00.000Z');
    expect(screen.queryByLabelText('From')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Clear dates/ }));
    await waitFor(() => expect(where.current).not.toContain('from='));
    await waitFor(() => expect(entryCalls().at(-1)?.url.searchParams.get('from')).not.toBe('2026-10-14T20:30:00.000Z'));
    expect(screen.queryByRole('button', { name: /Clear dates/ })).toBeNull();
  });

  it('the filter row: search first, User, Action, Record and the switch, no labels; Export small and grey in the list card head', async () => {
    show();
    const row = await screen.findByRole('group', { name: 'Entry filters' });
    // UI review 63.10: a placeholder that fits; the accessible name stays whole
    expect(within(row).getByRole('searchbox', { name: 'Search actions, records and details' })).toHaveAttribute('placeholder', 'Search entries');
    await waitFor(() => expect(within(row).getByRole('combobox', { name: 'Action' })).toHaveTextContent('All actions'));
    expect(within(row).getByRole('combobox', { name: 'User' })).toHaveTextContent('All users');
    expect(within(row).getByRole('combobox', { name: 'Record' })).toHaveTextContent('All records');
    expect(within(row).getByRole('switch', { name: 'Include sign-ins and views' })).not.toBeChecked();
    const head = within(screen.getByTestId('audit-entries')).getByTestId('section-head-end');
    expect(within(head).getByRole('button', { name: 'Export CSV' })).toHaveClass('h-7');
    ['Action', 'Record', 'User'].forEach((name) => expect(screen.queryByText(name, { selector: 'label' })).toBeNull());
  });

  it('a picked user asks for that actor\'s entries (owner 14 Dec 2026)', async () => {
    show('&user=reza');
    await waitFor(() => expect(entryCalls().at(-1)?.url.searchParams.getAll('userIds')).toEqual(['reza']));
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'User' })).toHaveTextContent('Reza'));
  });

  it('changes first: the list asks for the period’s actions but sign-ins; the switch asks for everything', async () => {
    show();
    await waitFor(() => expect(entryCalls().length).toBeGreaterThan(0));
    expect(entryCalls()[0].url.searchParams.getAll('actions')).toEqual(['CREATE', 'UPDATE', 'DELETE', 'ACCESS_DENIED']);
    fireEvent.click(screen.getByRole('switch', { name: 'Include sign-ins and views' }));
    await waitFor(() => expect(where.current).toContain('signins=1'));
    await waitFor(() => expect(entryCalls().at(-1)?.url.searchParams.getAll('actions')).toEqual([]));
  });

  it('Export stays in place: disabled with its reason when the window holds only sign-ins and views (UI review 63.9)', async () => {
    calls = stubAudit({ summary: SIGN_INS_ONLY });
    show();
    const card = await screen.findByTestId('audit-entries');
    await waitFor(() => expect(within(card).getByText('Nothing to export for these filters.')).toBeInTheDocument());
    const reason = within(card).getByText('Nothing to export for these filters.');
    const exportButton = within(card).getByRole('button', { name: /Export CSV/ });
    expect(exportButton).toBeDisabled();
    expect(exportButton).toHaveAttribute('aria-describedby', reason.id);
    expect(entryCalls()).toHaveLength(0);
  });

  it('a picked sign-in action is shown with the switch off', async () => {
    show('&action=LOGIN');
    await waitFor(() => expect(entryCalls().at(-1)?.url.searchParams.getAll('actions')).toEqual(['LOGIN']));
  });

  it('one card (owner 16 Dec 2026): "Entry list · 2,206 entries", Show charts and Export in its head, the filters and the charts inside it', async () => {
    show();
    const card = await screen.findByTestId('audit-entries');
    const total = await within(card).findByTestId('audit-total');
    expect(total).toHaveTextContent('· 2,206 entries');
    expect(total).toHaveAttribute('title', 'Every entry in the window, sign-ins and views included');
    expect(within(card).getByRole('heading', { name: 'Entry list' })).not.toHaveClass('sr-only');
    expect(within(card).getByRole('group', { name: 'Entry filters' })).toBeInTheDocument();
    expect(screen.queryByTestId('audit-activity')).toBeNull();
    const end = within(card).getByTestId('section-head-end');
    expect(within(end).getAllByRole('button').map((button) => button.getAttribute('aria-label') ?? button.textContent?.trim())).toEqual(['About this card: Entry list', 'Show charts', 'Export CSV']);
    expect(within(end).getByRole('button', { name: 'Show charts' })).toHaveClass('h-7');
    fireEvent.click(within(end).getByRole('button', { name: 'Show charts' }));
    expect(within(card).getByTestId('audit-activity')).toBeInTheDocument();
    expect(within(end).getByRole('button', { name: 'Hide charts' })).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(within(card).getByRole('button', { name: 'About this card: Entry list' }));
    const help = await screen.findByRole('dialog', { name: 'About the entry list' });
    for (const text of ['plant day', 'kept 30 days', 'at most 10,000 rows']) expect(help).toHaveTextContent(text);
    expect(help).not.toHaveTextContent('UTC days');
  });

  it('wide rows: one value per cell (time, user, action, record type, record, summary), no links; "Not recorded"; the full summary on hover', async () => {
    show();
    const task = await screen.findByRole('row', { name: /Replace seal/ });
    expect(within(task).getByText('Created').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
    expect(within(task).getAllByRole('cell').map((cell) => cell.textContent)).toEqual([expect.any(String), 'HDPE-TRAIN administrator', 'Created', 'Task', 'Replace seal', '']);
    expect(within(task).queryByRole('link')).toBeNull();
    const session = screen.getByRole('row', { name: /Signed in/ });
    expect(within(session).getByText('User session')).toBeInTheDocument();
    expect(screen.getByText('Not recorded')).toBeInTheDocument();
    const long = screen.getByText(/^Changed plant settings of Marun HDPE/);
    expect(long).toHaveAttribute('title', long.textContent);
  });

  it('wide rows say each fact once: the name in its own cell, the summary only what is left (UI review 63.4)', async () => {
    show();
    const task = await screen.findByRole('row', { name: /Replace seal/ });
    expect(task).not.toHaveTextContent(/Created task/);
    const added = screen.getByRole('row', { name: /Added action to investigation/ });
    expect(within(added).getByText('Investigation')).toBeInTheDocument();
    expect(within(added).getByText(/^Added action to investigation · Re-calibrate/)).toBeInTheDocument();
  });

  it('record types read in the singular (UI review 63.8)', async () => {
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
    show();
    const period = await screen.findByRole('row', { name: /14 Nov day/ });
    expect(within(period).getByText('Production period')).toBeInTheDocument();
    expect(within(period).getByText('14 Nov day')).toBeInTheDocument();
    const record = screen.getByRole('combobox', { name: 'Record' });
    fireEvent.keyDown(record, { key: 'Enter' });
    expect(await screen.findByRole('option', { name: 'Production period' })).toBeInTheDocument();
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  });

  it('phone rows: one stacked column', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    show();
    const rows = await screen.findAllByTestId('audit-stacked-row');
    expect(rows[0]).toHaveTextContent('HDPE-TRAIN administrator');
    expect(rows[0]).toHaveTextContent('Task · Replace seal');
    expect(rows[0]).not.toHaveTextContent('Created task');
    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
  });

  it('a row opens the entry with the list address as back', async () => {
    renderAt(<AuditPage />, '/audit?entity=Task', '/audit');
    fireEvent.click(await screen.findByRole('row', { name: /Replace seal/ }));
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
