import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { sessionAuthorityKey } from '@/features/auth/session-authority-key';
import type { AuthenticatedUser } from '@/services/api/authApi';
import { actAs } from '@/test/acting-user';
import { EMPTY_CASE_FILTERS } from '../model/case-filters';
import { formFromCase } from '../model/rca-form';
import { CaseTable } from '../pages/case-table';
import { retainedDefinitionDrafts } from './definition/retained-definition-drafts';
import { CLOSED_CASE, CLOSED_TITLE, DRAFT_CASE, DRAFT_TITLE, NOW } from './page19-fixtures';
import { recordWhere, renderWorkspace, stubWorkspace, where } from './page19-render';
import { WhereProbe } from './page19-where-probe';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const header = () => screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;
const labels = () => screen.getByRole('region', { name: 'Investigation state' });
const tabs = () => screen.getByRole('navigation', { name: 'Investigation sections' });
const loaded = () => screen.findByRole('region', { name: 'Investigation state' });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin');
  retainedDefinitionDrafts.setOwner(null);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  retainedDefinitionDrafts.setOwner(null);
});

describe('owner P03 D5: the title line', () => {
  it('"RCA analysis › <investigation>": one h1, the parent link to the list, no eyebrow, the browser tab names both', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(CLOSED_TITLE);
    expect(within(header()).getByRole('link', { name: 'RCA analysis' })).toHaveAttribute('href', '/rca');
    expect(within(header()).queryByText('Asset reliability')).toBeNull();
    expect(header().querySelector('[data-exit-glyph]')).toBeNull();
    expect(document.title.startsWith(`RCA analysis · ${CLOSED_TITLE}`)).toBe(true);
  });

  it('the parent link returns to the list with the query the investigation was opened from, on every tab', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c1/evidence', { rcaListSearch: '?status=Closed' });
    await loaded();
    expect(within(header()).getByRole('link', { name: 'RCA analysis' })).toHaveAttribute('href', '/rca?status=Closed');
    fireEvent.click(within(tabs()).getByRole('link', { name: 'History' }));
    expect(within(header()).getByRole('link', { name: 'RCA analysis' })).toHaveAttribute('href', '/rca?status=Closed');
  });

  it('a row of the RCA list opens the investigation with the list query for that way back', async () => {
    stubWorkspace();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/rca?status=Closed']}>
          <WhereProbe onChange={recordWhere} />
          <Routes>
            <Route path="/rca" element={<CaseTable filters={EMPTY_CASE_FILTERS} empty={{ text: 'none' }} />} />
            <Route path="*" element={<p>Another page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByText(CLOSED_TITLE));
    expect(where.current).toBe('/rca/c1');
    expect(where.state).toEqual({ rcaListSearch: '?status=Closed' });
  });

  it('the dropdown top right searches the server and keeps the tab', async () => {
    const urls = stubWorkspace();
    renderWorkspace('/rca/c1/evidence');
    await loaded();
    const field = within(header()).getByRole('combobox', { name: 'Investigation' });
    expect(field).toHaveAttribute('title', CLOSED_TITLE);
    await userEvent.type(field, 'Pelletiser');
    await waitFor(() => expect(urls.some((url) => url.pathname.endsWith('/rcas') && url.searchParams.get('q') === 'Pelletiser')).toBe(true));
    fireEvent.click(await screen.findByRole('option', { name: `${DRAFT_TITLE} · Draft` }));
    expect(where.current).toBe('/rca/c2/evidence');
  });

  it('More: Export PDF (money roles), Export data, Copy link; no Delete on a closed investigation', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    await userEvent.click(within(header()).getByRole('button', { name: 'More' }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Export PDF…' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Investigation (JSON)' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Copy link' })).toBeInTheDocument();
    expect(within(menu).queryByRole('menuitem', { name: 'Delete…' })).toBeNull();
  });

  it('an operator gets no Export PDF in More', async () => {
    actAs('operator');
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    await userEvent.click(within(header()).getByRole('button', { name: 'More' }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).queryByRole('menuitem', { name: 'Export PDF…' })).toBeNull();
    expect(within(menu).getByRole('menuitem', { name: 'Investigation (JSON)' })).toBeInTheDocument();
  });
});

describe('owner P03 D5: the label row', () => {
  it('status with tone and glyph, neutral priority, class, unit, lead, the trigger stop, the approved loss to Overview › Outcome, the target', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    const status = within(labels()).getByTestId('case-status');
    expect(status).toHaveTextContent('Closed');
    expect(status).toHaveAttribute('data-tone', 'success');
    expect(status.querySelector('svg')).not.toBeNull();
    expect(within(labels()).getByText('High priority')).toHaveAttribute('data-tone', 'neutral');
    expect(within(labels()).getByTestId('case-class')).toHaveTextContent('Significant');
    expect(await within(labels()).findByText('HDPE Extruder 1')).toBeInTheDocument();
    expect(await within(labels()).findByText('Lead Farid')).toBeInTheDocument();
    expect(await within(labels()).findByRole('link', { name: 'Stop · 17 Oct 08:00' })).toHaveAttribute('href', '/events/e1');
    expect(await within(labels()).findByRole('link', { name: 'Approved loss 28 t · 4,200 USD' })).toHaveAttribute('href', '/rca/c1#outcome');
    const target = within(labels()).getByTestId('case-dates');
    expect(target).toHaveTextContent('Target 30 Nov');
    expect(target.getAttribute('title')).toMatch(/^Opened 18\sOct · closed 18\sOct$/);
  });

  it('an operator reads the approved loss in tonnes only', async () => {
    actAs('operator');
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    expect(await within(labels()).findByRole('link', { name: 'Approved loss 28 t' })).toBeInTheDocument();
    expect(labels().textContent).not.toContain('USD');
  });

  it('the draft: Draft neutral, priority not set, not classified, no lead, nothing linked, no approved loss, no target', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c2');
    await loaded();
    expect(within(labels()).getByTestId('case-status')).toHaveAttribute('data-tone', 'neutral');
    expect(within(labels()).getByTestId('case-status')).toHaveTextContent('Draft');
    expect(within(labels()).getByText('Priority not set')).toBeInTheDocument();
    expect(within(labels()).getByText('Not classified')).toBeInTheDocument();
    expect(within(labels()).getByText('No team lead')).toBeInTheDocument();
    expect(await within(labels()).findByText('Not linked to an event')).toBeInTheDocument();
    expect(await within(labels()).findByText('No approved loss yet')).toBeInTheDocument();
    expect(within(labels()).getByTestId('case-dates')).toHaveTextContent('No target date');
  });

  it('Closure review waits for an approver: a warning status with its glyph; the priority word stays neutral', async () => {
    const review = { ...CLOSED_CASE, id: 'c3', status: 'Closure Review', priority: 'Critical', actualCloseDate: null };
    stubWorkspace({ answers: [[/\/rcas\/c3$/, () => review], [/\/rcas\/c3\/links$/, () => []]] });
    renderWorkspace('/rca/c3');
    await loaded();
    const status = within(labels()).getByTestId('case-status');
    expect(status).toHaveTextContent('Closure review');
    expect(status).toHaveAttribute('data-tone', 'warning');
    expect(within(labels()).getByText('Critical priority')).toHaveAttribute('data-tone', 'neutral');
    expect(within(labels()).queryByTestId('case-lock')).toBeNull();
  });

  it('the lock label: a writer on a closed investigation reads "Closed: read only", a reader "Read only", the reason on hover and focus', async () => {
    actAs('reliability_engineer');
    stubWorkspace();
    const view = renderWorkspace('/rca/c1/evidence');
    await loaded();
    const closed = within(labels()).getByTestId('case-lock');
    expect(closed).toHaveTextContent('Closed: read only');
    expect(closed).toHaveAccessibleDescription(/Reopen with a reason/);
    view.unmount();
    actAs('production_accountant');
    renderWorkspace('/rca/c1');
    await loaded();
    const chip = within(labels()).getByTestId('case-lock');
    expect(chip).toHaveTextContent(/^Read only$/);
    expect(chip).toHaveAccessibleDescription(/Reliability engineers and manager approvers change investigations/);
    expect(chip).toHaveAttribute('tabindex', '0');
  });

  it('a writer on an open investigation gets no lock label', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c2');
    await loaded();
    expect(within(labels()).queryByTestId('case-lock')).toBeNull();
  });

  it('a recurring closed investigation carries one "!" on its status', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    expect(await screen.findByTestId('case-recurred')).toBeInTheDocument();
    expect(screen.queryByTestId('reevaluate-notice')).toBeNull();
  });
});

describe('owner P03 D8: the five tabs and the old addresses', () => {
  it('five tab links in order; the current one marked; Edit problem hides the tabs', async () => {
    stubWorkspace();
    const view = renderWorkspace('/rca/c1/history');
    await loaded();
    const links = within(tabs()).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('data-testid'))).toEqual(['tab-overview', 'tab-evidence', 'tab-analysis', 'tab-actions', 'tab-history']);
    expect(screen.getByTestId('tab-history')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('tab-overview')).not.toHaveAttribute('aria-current');
    view.unmount();
    renderWorkspace('/rca/c2/definition');
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit problem' }, { timeout: 10000 })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Investigation sections' })).toBeNull();
    expect(screen.getByTestId('page-parent')).toHaveTextContent(DRAFT_TITLE);
    expect(screen.getByRole('region', { name: 'Investigation state' })).toBeInTheDocument();
  }, 20000);

  it('/links goes to Evidence › Linked records keeping the query; /links#outcome to Overview › Outcome', async () => {
    stubWorkspace();
    const view = renderWorkspace('/rca/c1/links', { rcaListSearch: '?status=Closed' });
    await loaded();
    await waitFor(() => expect(where.current).toBe('/rca/c1/evidence#links'));
    expect(where.state).toEqual({ rcaListSearch: '?status=Closed' });
    view.unmount();
    renderWorkspace('/rca/c1/links#outcome');
    await loaded();
    await waitFor(() => expect(where.current).toBe('/rca/c1#outcome'));
  });

  it('notes: a kept definition draft is a warning note on another tab', async () => {
    const user = { id: 'user-1', role: 'SuperAdmin', tenantId: 'tenant-a', homeTenantId: 'tenant-a', scopes: [] } as unknown as AuthenticatedUser;
    const owner = `${sessionAuthorityKey(user)}:tenant-a`;
    retainedDefinitionDrafts.setOwner(owner);
    retainedDefinitionDrafts.write(owner, 'c2', { form: formFromCase(DRAFT_CASE, 'Asia/Tehran'), rowVersion: 1, timezone: 'Asia/Tehran' });
    stubWorkspace();
    renderWorkspace('/rca/c2/evidence');
    await loaded();
    const note = screen.getByTestId('pending-definition-draft');
    expect(note).toHaveTextContent('Unsaved changes to the definition are kept as a draft for this session.');
    expect(within(note).getByRole('link', { name: 'Open the definition to save or discard them' })).toHaveAttribute('href', '/rca/c2/definition');
  });
});

describe('states and dates', () => {
  it('while the investigation loads, the title line with its dropdown and way back stays', () => {
    stubWorkspace({ pendingCase: true });
    renderWorkspace('/rca/c1');
    expect(screen.getByRole('heading', { level: 1, name: 'Investigation' })).toBeInTheDocument();
    expect(within(header()).getByRole('combobox', { name: 'Investigation' })).toBeInTheDocument();
    expect(within(header()).getByRole('link', { name: 'RCA analysis' })).toBeInTheDocument();
  });

  it('a failed read shows the error with Retry, and no empty text', async () => {
    stubWorkspace({ failCase: true });
    renderWorkspace('/rca/c1');
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(within(header()).getByRole('combobox', { name: 'Investigation' })).toBeInTheDocument();
    expect(screen.queryByText(/^No /)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Investigation state' })).toBeNull();
  });

  it('the frame writes short plant dates, never ISO days', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    await within(labels()).findByRole('link', { name: /Approved loss/ });
    // the title is the stored title (it may carry a day as typed); the frame's own words never do
    for (const part of [labels(), tabs()]) expect(part.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });
});
