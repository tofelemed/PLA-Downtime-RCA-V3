import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { CAUSE_ID, CLOSED_ID, DRAFT_ID, NOW } from './page18-test-fixtures';
import { renderList, stubList, tooWide, viewportMatcher, where } from './page18-test-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
const plant = vi.hoisted(() => ({ selection: null as { unit?: { id: string } } | null }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: plant.selection }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const card = () => screen.getByRole('region', { name: 'Investigations' });
const filters = () => screen.getByRole('group', { name: 'Investigation filters' });
const table = () => screen.getByTestId('case-list');
const rowOf = async (title: string) => (await within(table()).findByText(title)).closest('tr') as HTMLElement;
const header = () => screen.getByRole('heading', { level: 1, name: 'RCA analysis' }).closest('header') as HTMLElement;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('SuperAdmin', 'admin');
  plant.selection = null;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('P03 D1: header, tabs and New investigation', () => {
  it('eyebrow Reliability, the tabs top right and New investigation at the far right; no band under the header', async () => {
    stubList();
    renderList('/rca');
    expect(within(header()).getByText('Reliability')).toBeInTheDocument();
    const nav = within(header()).getByRole('navigation', { name: 'RCA analysis tabs' });
    const newCase = within(header()).getByTestId('new-case');
    expect(newCase).toHaveTextContent('New investigation');
    expect(newCase).toHaveAttribute('href', '/rca/new');
    expect(nav.compareDocumentPosition(newCase) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByTestId('case-summary')).toBeNull();
    expect(screen.queryByTestId('band-summary')).toBeNull();
    await screen.findByTestId('case-kpis');
  });

  it('the tabs are links, same test ids, no tablist', () => {
    stubList();
    renderList('/rca');
    const nav = screen.getByRole('navigation', { name: 'RCA analysis tabs' });
    const cases = within(nav).getByRole('link', { name: 'Investigations' });
    expect(cases).toHaveAttribute('aria-current', 'page');
    expect(cases).toHaveAttribute('data-testid', 'tab-cases');
    expect(within(nav).getByRole('link', { name: 'Actions' })).toHaveAttribute('href', expect.stringContaining('tab=actions'));
    expect(within(nav).getByTestId('tab-action-queue')).not.toHaveAttribute('aria-current');
    expect(within(nav).getByRole('link', { name: 'Recommended' })).toHaveAttribute('href', '/rca?tab=recommended');
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('a reader without RCA write sees New investigation closed, with the reason on hover', () => {
    actAs('production_engineer');
    stubList();
    renderList('/rca');
    const button = within(header()).getByRole('button', { name: 'New investigation' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription('Only reliability engineers and manager approvers open investigations.');
    expect(within(header()).queryByRole('link', { name: 'New investigation' })).toBeNull();
  });
});

describe('P03 D2: the six KPI cards', () => {
  it('label and value from /rcas/summary, Awaiting closure approval from its Closure Review row, each opening its list', async () => {
    stubList();
    renderList('/rca');
    const kpis = screen.getByTestId('case-kpis');
    const value = (key: string) => within(within(kpis).getByTestId(`case-kpi-${key}`)).getByTestId('kpi-card-value');
    await waitFor(() => expect(value('open')).toHaveTextContent('1'));
    expect(within(kpis).getByTestId('case-kpi-open')).toHaveTextContent('Open investigations');
    expect(value('closureReview')).toHaveTextContent('1');
    expect(within(kpis).getByTestId('case-kpi-closureReview')).toHaveTextContent('Awaiting closure approval');
    const links = within(kpis).getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(links).toEqual([
      '/rca?open=true',
      '/rca?status=Closure+Review',
      '/rca?due=overdue',
      '/rca?priority=Critical&open=true',
      '/rca?tab=actions&mine=false&overdue=true',
      '/rca?tab=actions&mine=false&effectiveness=pending',
    ]);
  });

  it('a card opens its filtered list', async () => {
    stubList();
    renderList('/rca');
    fireEvent.click(screen.getByTestId('case-kpi-overdue'));
    await waitFor(() => expect(where.current).toBe('/rca?due=overdue'));
  });
});

describe('P03 D3: the header unit drives the cards and the list', () => {
  it('with a header unit both requests carry it; without one neither does', async () => {
    plant.selection = { unit: { id: 'u2' } };
    const calls = stubList();
    const { unmount } = renderList('/rca');
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/rcas/summary'))).toBe(true));
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/rcas'))).toBe(true));
    const reads = calls.filter((call) => /\/rcas(\/summary)?$/.test(call.url.pathname));
    expect(reads.every((call) => call.url.searchParams.get('unitId') === 'u2')).toBe(true);
    expect(reads.some((call) => call.url.searchParams.has('from') || call.url.searchParams.has('to'))).toBe(false);
    unmount();
    plant.selection = null;
    const plain = stubList();
    renderList('/rca');
    await waitFor(() => expect(plain.some((call) => call.url.pathname.endsWith('/rcas/summary'))).toBe(true));
    expect(plain.filter((call) => /\/rcas(\/summary)?$/.test(call.url.pathname)).every((call) => !call.url.searchParams.has('unitId'))).toBe(true);
  });
});

describe('P03 D1: the Investigations card head', () => {
  it('search first, then Status, Priority, Target date, Open or closed; no "?" and no status chips', () => {
    stubList();
    renderList('/rca');
    expect(within(card()).getByTestId('section-filters')).toContainElement(filters());
    const controls = [...filters().querySelectorAll<HTMLElement>('input, select')];
    expect(controls.map((control) => control.getAttribute('aria-label') ?? document.querySelector(`label[for="${control.id}"]`)?.textContent)).toEqual([
      'Search investigation titles',
      'Status',
      'Priority',
      'Target date',
      'Open or closed',
    ]);
    expect(within(filters()).getByRole('searchbox', { name: 'Search investigation titles' })).toHaveAttribute('placeholder', 'Search titles');
    expect(within(filters()).getByRole('combobox', { name: 'Status' })).toHaveDisplayValue('All statuses');
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('the cause-code chip sits with the filters, its name only (D13)', async () => {
    stubList();
    renderList(`/rca?causeCodeId=${CAUSE_ID}`);
    await waitFor(() => expect(within(filters()).getByTestId('case-cause-filter')).toHaveTextContent('Cause: Gearbox failure'));
    expect(within(filters()).getByTestId('case-cause-filter')).not.toHaveTextContent('MECH-GEARBOX');
  });

  it('a status choice goes to the URL', () => {
    stubList();
    renderList('/rca');
    fireEvent.change(within(filters()).getByRole('combobox', { name: 'Status' }), { target: { value: 'Analysis' } });
    expect(where.current).toBe('/rca?status=Analysis');
  });

  it('filter race: a status and a priority chosen in one transition both reach the URL', () => {
    stubList();
    renderList('/rca');
    act(() => {
      fireEvent.change(within(filters()).getByRole('combobox', { name: 'Status' }), { target: { value: 'Analysis' } });
      fireEvent.change(within(filters()).getByRole('combobox', { name: 'Priority' }), { target: { value: 'High' } });
    });
    const params = new URLSearchParams(where.current.split('?')[1]);
    expect(params.get('status')).toBe('Analysis');
    expect(params.get('priority')).toBe('High');
  });

  it('filter race review: a status, a priority, then every status again keeps only the priority', () => {
    stubList();
    renderList('/rca');
    const status = within(filters()).getByRole('combobox', { name: 'Status' });
    act(() => {
      fireEvent.change(status, { target: { value: 'Analysis' } });
      fireEvent.change(within(filters()).getByRole('combobox', { name: 'Priority' }), { target: { value: 'High' } });
      fireEvent.change(status, { target: { value: 'all' } });
    });
    expect(where.current).toBe('/rca?priority=High');
  });
});

describe('P03 §10 item 1: the Investigations table', () => {
  it('status badges carry tone, glyph and word; Closure review is warning', async () => {
    stubList();
    renderList('/rca');
    const closed = within(await rowOf('Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)')).getByText('Closed');
    expect(closed).toHaveAttribute('data-tone', 'success');
    expect(closed.querySelector('svg')).not.toBeNull();
    expect(within(await rowOf('Screen changer pressure spikes')).getByText('Closure review')).toHaveAttribute('data-tone', 'warning');
  });

  it('a null priority reads "Not set" (D11)', async () => {
    stubList();
    renderList('/rca');
    const draft = await rowOf('Pelletiser cutter vibration 2026-10-24 (UI review test case)');
    expect(within(draft).getByText('Not set')).toBeInTheDocument();
    expect(within(draft).queryByText('Medium')).toBeNull();
  });

  it('one value per cell: Actions done and Overdue actions are two columns, "—" when none', async () => {
    stubList();
    renderList('/rca');
    const heads = within(table()).getAllByRole('columnheader').map((th) => th.textContent);
    expect(heads).toEqual(expect.arrayContaining(['Actions done', 'Overdue actions']));
    const review = await rowOf('Screen changer pressure spikes');
    expect(within(review).getByTestId('case-actions-done')).toHaveTextContent('1 of 3');
    expect(within(review).getByTestId('case-actions-overdue')).toHaveAttribute('data-tone', 'warning');
    expect(within(review).getByTestId('case-actions-overdue')).toHaveTextContent('1');
    const draft = await rowOf('Pelletiser cutter vibration 2026-10-24 (UI review test case)');
    expect(within(draft).queryByTestId('case-actions-done')).toBeNull();
    expect(within(draft).queryByTestId('case-actions-overdue')).toBeNull();
  });

  it('dates in the short plant form, the year only outside this plant year', async () => {
    stubList();
    renderList('/rca');
    const closed = await rowOf('Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)');
    expect(within(closed).getByText('30 Nov')).toBeInTheDocument();
    expect(within(closed).getByTestId('case-trigger')).toHaveTextContent('Stop 17 Oct 08:00');
    expect(within(await rowOf('Screen changer pressure spikes')).getByText('2 Dec 2025')).toBeInTheDocument();
  });

  it('the whole row opens its investigation', async () => {
    stubList();
    renderList('/rca');
    fireEvent.click(await rowOf('Pelletiser cutter vibration 2026-10-24 (UI review test case)'));
    expect(where.current).toBe(`/rca/${DRAFT_ID}`);
  });

  it('on a phone each investigation is stacked lines, every fact kept', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubList();
    renderList('/rca');
    const row = await rowOf('Screen changer pressure spikes');
    expect(within(table()).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Investigation']);
    expect(row).toHaveTextContent('Lead Farid');
    expect(row).toHaveTextContent('Actions done 1 of 3');
    expect(row).toHaveTextContent('Overdue 1');
    expect(tooWide(card())).toEqual([]);
    fireEvent.click(await rowOf('Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)'));
    expect(where.current).toBe(`/rca/${CLOSED_ID}`);
  });
});

describe('empty and failed states', () => {
  it('no investigation and no filter: "No investigations yet." without Clear filters', async () => {
    stubList({ cases: [] });
    renderList('/rca');
    expect(await within(card()).findByText('No investigations yet.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  });

  it('no match with filters set: Clear filters', async () => {
    stubList({ cases: [] });
    renderList('/rca?status=Analysis');
    expect(await within(card()).findByText('No investigation matches these filters.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(where.current).toBe('/rca');
  });

  it('a failed list shows the error with Retry, never the empty text', async () => {
    stubList({ failCases: true });
    renderList('/rca');
    expect(await within(card()).findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.queryByText('No investigations yet.')).toBeNull();
  });
});
