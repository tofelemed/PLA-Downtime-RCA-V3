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
import { recordWhere, renderWorkspace, stubWorkspace, viewportMatcher, where } from './page19-render';
import { WhereProbe } from './page19-where-probe';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const band = () => screen.getByRole('group', { name: 'Investigation' });
const strip = () => screen.getByRole('region', { name: 'Investigation state' });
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

describe('page 19 phase A: header and band (rulings 1–3, C-1)', () => {
  it('the header is the eyebrow and the title; the browser tab names the investigation', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    const [title] = screen.getAllByRole('heading', { level: 1 });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(title).toHaveTextContent(/^Investigation$/);
    expect(within(title.closest('header') as HTMLElement).getByText('Asset reliability')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: /breadcrumb/i })).toBeNull();
    expect(document.title.startsWith(`${CLOSED_TITLE} · Investigation`)).toBe(true);
  });

  it('the band: the selector first, the exports, then the main exit last with its glyph', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    const field = within(band()).getByRole('combobox', { name: 'Investigation' });
    expect(field).toHaveAttribute('title', CLOSED_TITLE);
    expect(field).toHaveAttribute('placeholder', CLOSED_TITLE);
    expect(within(band()).getByRole('button', { name: 'Export PDF' })).toBeInTheDocument();
    expect(within(band()).getByRole('button', { name: 'Export' })).toBeInTheDocument();
    const controls = band().querySelectorAll('input, button, a');
    expect(controls[0]).toBe(field);
    const exit = controls[controls.length - 1];
    expect(exit).toHaveTextContent(/^RCA analysis$/);
    expect(exit).toHaveAttribute('href', '/rca');
    expect(exit.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(band()).queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('the exit returns to the list with the query the investigation was opened from', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c1/evidence', { rcaListSearch: '?status=Closed' });
    await loaded();
    expect(within(band()).getByRole('link', { name: 'RCA analysis' })).toHaveAttribute('href', '/rca?status=Closed');
    fireEvent.click(within(tabs()).getByRole('link', { name: 'History' }));
    expect(within(band()).getByRole('link', { name: 'RCA analysis' })).toHaveAttribute('href', '/rca?status=Closed');
  });

  it('a row of the RCA list opens the investigation with the list query for that exit', async () => {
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

  it('an operator gets no Export PDF', async () => {
    actAs('operator');
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    expect(within(band()).queryByRole('button', { name: 'Export PDF' })).toBeNull();
    expect(within(band()).getByRole('button', { name: 'Export' })).toBeInTheDocument();
  });

  it('the selector searches the server and keeps the section', async () => {
    const urls = stubWorkspace();
    renderWorkspace('/rca/c1/evidence');
    await loaded();
    const field = within(band()).getByRole('combobox', { name: 'Investigation' });
    await userEvent.type(field, 'Pelletiser');
    await waitFor(() => expect(urls.some((url) => url.pathname.endsWith('/rcas') && url.searchParams.get('q') === 'Pelletiser')).toBe(true));
    fireEvent.click(await screen.findByRole('option', { name: `${DRAFT_TITLE} · Draft` }));
    expect(where.current).toBe('/rca/c2/evidence');
  });

  it('on a phone the band is one button with the title, opening the selector, exports and exit', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    const summary = within(band()).getByTestId('band-summary');
    expect(summary).toHaveTextContent(CLOSED_TITLE);
    expect(within(band()).queryByRole('combobox', { name: 'Investigation' })).toBeNull();
    fireEvent.click(summary);
    const sheet = await screen.findByRole('dialog', { name: 'Investigation' });
    expect(within(sheet).getByRole('combobox', { name: 'Investigation' })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Export PDF' })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Export' })).toBeInTheDocument();
    expect(within(sheet).getByRole('link', { name: 'RCA analysis' })).toHaveAttribute('href', '/rca');
  });
});

describe('page 19 phase A: the case strip (ruling 4, Asks 2, 4, 5)', () => {
  it('status with tone and glyph, neutral priority, unit, the trigger stop and the approved loss to the Outcome', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    const status = within(strip()).getByTestId('case-status');
    expect(status).toHaveTextContent('Closed');
    expect(status).toHaveAttribute('data-tone', 'success');
    expect(status.querySelector('svg')).not.toBeNull();
    expect(within(strip()).getByText('High priority')).toHaveAttribute('data-tone', 'neutral');
    expect(await within(strip()).findByText('HDPE Extruder 1')).toBeInTheDocument();
    expect(await within(strip()).findByRole('link', { name: 'Stop · 17\u00a0Oct\u00a008:00' })).toHaveAttribute('href', '/events/e1');
    expect(within(strip()).queryByText(/more event/)).toBeNull();
    expect(await within(strip()).findByRole('link', { name: 'Approved loss 28 t · 4,200 USD' })).toHaveAttribute('href', '/rca/c1/links#outcome');
  });

  it('an operator reads the approved loss in tonnes only', async () => {
    actAs('operator');
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    expect(await within(strip()).findByRole('link', { name: 'Approved loss 28 t' })).toBeInTheDocument();
    expect(strip().textContent).not.toContain('USD');
  });

  it('the draft: Draft neutral, Priority not set, nothing linked, no approved loss', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c2');
    await loaded();
    expect(within(strip()).getByTestId('case-status')).toHaveAttribute('data-tone', 'neutral');
    expect(within(strip()).getByTestId('case-status')).toHaveTextContent('Draft');
    expect(within(strip()).getByText('Priority not set')).toBeInTheDocument();
    expect(await within(strip()).findByText('Not linked to an event')).toBeInTheDocument();
    expect(await within(strip()).findByText('No approved loss yet')).toBeInTheDocument();
  });

  it('Closure review waits for an approver: a warning status with its glyph (R-1); the priority word stays neutral', async () => {
    const review = { ...CLOSED_CASE, id: 'c3', status: 'Closure Review', priority: 'Critical', actualCloseDate: null };
    stubWorkspace({ answers: [[/\/rcas\/c3$/, () => review], [/\/rcas\/c3\/links$/, () => []]] });
    renderWorkspace('/rca/c3');
    await loaded();
    const status = within(strip()).getByTestId('case-status');
    expect(status).toHaveTextContent('Closure review');
    expect(status).toHaveAttribute('data-tone', 'warning');
    expect(status.querySelector('svg')).not.toBeNull();
    expect(within(strip()).getByText('Critical priority')).toHaveAttribute('data-tone', 'neutral');
    expect(within(strip()).queryByTestId('case-lock')).toBeNull();
  });

  it('lock chip: a writer on a closed investigation goes to the workflow; a reader learns who changes it', async () => {
    actAs('reliability_engineer');
    stubWorkspace();
    const view = renderWorkspace('/rca/c1/evidence');
    await loaded();
    expect(within(strip()).getByText('Closed: read only')).toBeInTheDocument();
    expect(within(strip()).getByRole('link', { name: 'Go to workflow' })).toHaveAttribute('href', '/rca/c1#rca-workflow');
    expect(screen.queryByTestId('closed-case-notice')).toBeNull();
    view.unmount();
    actAs('production_accountant');
    renderWorkspace('/rca/c1');
    await loaded();
    const chip = within(strip()).getByTestId('case-lock');
    expect(chip).toHaveTextContent(/^Read only$/);
    expect(chip).toHaveAccessibleDescription(/Reliability engineers and manager approvers change investigations/);
    expect(chip).toHaveAttribute('tabindex', '0');
  });

  it('a writer on an open investigation gets no lock chip', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c2');
    await loaded();
    expect(within(strip()).queryByTestId('case-lock')).toBeNull();
  });
});

describe('page 19 phase A: tabs, foot strip and notes (rulings 5–7)', () => {
  it('six tab links in order; the current one marked; the definition marks Overview', async () => {
    stubWorkspace();
    const view = renderWorkspace('/rca/c1/links');
    await loaded();
    const links = within(tabs()).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('data-testid'))).toEqual(['tab-overview', 'tab-evidence', 'tab-analysis', 'tab-actions', 'tab-links', 'tab-history']);
    expect(screen.getByTestId('tab-links')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('tab-links').className).toContain('bg-surface-selected');
    expect(screen.getByTestId('tab-overview')).not.toHaveAttribute('aria-current');
    view.unmount();
    renderWorkspace('/rca/c1/definition');
    await loaded();
    expect(screen.getByTestId('tab-overview')).toHaveAttribute('aria-current', 'page');
  });

  it('the state strip carries the set dates; no foot strip and no "Next" link on any tab (owner 9 Dec 2026)', async () => {
    stubWorkspace();
    const view = renderWorkspace('/rca/c1');
    await loaded();
    expect(within(strip()).getByTestId('case-dates')).toHaveTextContent('Opened 18 Oct · target 30 Nov · closed 18 Oct');
    expect(screen.queryByTestId('case-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
    view.unmount();
    renderWorkspace('/rca/c1/history');
    await loaded();
    expect(within(strip()).getByTestId('case-dates')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
  });

  it('a draft\'s dates read its opening day only', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c2/evidence');
    await loaded();
    const dates = within(strip()).getByTestId('case-dates');
    expect(dates.textContent).toMatch(/^Opened 24\sOct/);
    expect(dates).not.toHaveTextContent('target');
  });

  it('notes: a kept definition draft is a warning note on another tab; the re-evaluate notice shows on Overview only', async () => {
    const user = { id: 'user-1', role: 'SuperAdmin', tenantId: 'tenant-a', homeTenantId: 'tenant-a', scopes: [] } as unknown as AuthenticatedUser;
    const owner = `${sessionAuthorityKey(user)}:tenant-a`;
    retainedDefinitionDrafts.setOwner(owner);
    retainedDefinitionDrafts.write(owner, 'c2', { form: formFromCase(DRAFT_CASE, 'Asia/Tehran'), rowVersion: 1, timezone: 'Asia/Tehran' });
    stubWorkspace();
    const view = renderWorkspace('/rca/c2/evidence');
    await loaded();
    const note = screen.getByTestId('pending-definition-draft');
    expect(note).toHaveTextContent('Unsaved changes to the definition are kept as a draft for this session.');
    expect(note.className).toContain('border-status-warning-fg');
    expect(within(note).getByRole('link', { name: 'Open the definition to save or discard them' })).toHaveAttribute('href', '/rca/c2/definition');
    view.unmount();
    const overview = renderWorkspace('/rca/c1');
    expect(await screen.findByTestId('reevaluate-notice')).toHaveTextContent('The failure mode recurs above its baseline since this investigation was closed.');
    overview.unmount();
    renderWorkspace('/rca/c1/history');
    await loaded();
    expect(screen.queryByTestId('reevaluate-notice')).toBeNull();
  });
});

describe('page 19 phase A: states, cards and dates (rulings 8, 43, 45)', () => {
  it('while the investigation loads, the header and the band with its selector stay', () => {
    stubWorkspace({ pendingCase: true });
    renderWorkspace('/rca/c1');
    expect(screen.getByRole('heading', { level: 1, name: 'Investigation' })).toBeInTheDocument();
    expect(within(band()).getByRole('combobox', { name: 'Investigation' })).toBeInTheDocument();
    expect(within(band()).getByRole('link', { name: 'RCA analysis' })).toBeInTheDocument();
  });

  it('a failed read shows the error with Retry, and no empty text', async () => {
    stubWorkspace({ failCase: true });
    renderWorkspace('/rca/c1');
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(within(band()).getByRole('combobox', { name: 'Investigation' })).toBeInTheDocument();
    expect(screen.queryByText(/^No /)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Investigation state' })).toBeNull();
  });

  it('every case card is the framed card with one help button (the Workflow card on Overview)', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    expect(await screen.findAllByRole('button', { name: 'About this card: Workflow' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'About Workflow' })).toBeNull();
  });

  it('the frame writes short plant dates, never ISO days', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c1');
    await loaded();
    await within(strip()).findByRole('link', { name: /Approved loss/ });
    const header = screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;
    for (const part of [header, band(), strip(), tabs()]) expect(part.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });
});
