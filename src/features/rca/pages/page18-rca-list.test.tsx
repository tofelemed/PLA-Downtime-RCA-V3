import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { CAUSE_ID, CLOSED_ID, DRAFT_ID, NOW, REVIEW_ID } from './page18-test-fixtures';
import { renderList, stubList, tooWide, viewportMatcher, where } from './page18-test-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const card = () => screen.getByRole('region', { name: 'Investigations' });
const band = () => screen.getByRole('group', { name: 'Investigation filters' });
const table = () => screen.getByTestId('case-list');
const rowOf = async (title: string) => (await within(table()).findByText(title)).closest('tr') as HTMLElement;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('SuperAdmin', 'admin');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('page 18: header and tabs', () => {
  it('the header is the eyebrow and the title, nothing else (Ask 1, ruling 1)', async () => {
    stubList();
    renderList('/rca');
    const header = screen.getByRole('heading', { level: 1, name: 'RCA analysis' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Asset reliability')).toBeInTheDocument();
    expect(within(header).queryByTestId('case-summary')).toBeNull();
    expect(within(header).queryByTestId('new-case')).toBeNull();
    await screen.findByTestId('case-summary');
  });

  it('the tabs are links in a navigation row, same test ids, no tablist (ruling 2)', () => {
    stubList();
    renderList('/rca');
    const nav = screen.getByRole('navigation', { name: 'RCA analysis tabs' });
    const cases = within(nav).getByRole('link', { name: 'Investigations' });
    expect(cases).toHaveAttribute('aria-current', 'page');
    expect(cases).toHaveAttribute('data-testid', 'tab-cases');
    expect(within(nav).getByRole('link', { name: 'Actions' })).toHaveAttribute('href', expect.stringContaining('tab=actions'));
    expect(within(nav).getByTestId('tab-action-queue')).not.toHaveAttribute('aria-current');
    expect(within(nav).getByRole('link', { name: 'Recommended' })).toHaveAttribute('href', '/rca?tab=recommended');
    expect(within(nav).getByTestId('tab-recommended')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});

describe('page 18: the Investigations band (ruling 3)', () => {
  it('line 1 holds the unlabelled search with New investigation at its end; line 2 the four selects named by their options', async () => {
    stubList();
    renderList('/rca');
    expect(within(band()).getByRole('searchbox', { name: 'Search investigation titles' })).toBeInTheDocument();
    expect(screen.queryByText('Search')).toBeNull();
    for (const name of ['Status', 'Priority', 'Target date', 'Open or closed']) {
      const select = within(band()).getByRole('combobox', { name });
      expect(document.querySelector(`label[for="${select.id}"]`)).toHaveClass('sr-only');
    }
    expect(within(band()).getByRole('combobox', { name: 'Status' })).toHaveDisplayValue('All statuses');
    const lineOne = band().querySelector('[data-band-line="1"]') as HTMLElement;
    const newCase = within(lineOne).getByTestId('new-case');
    expect(newCase).toHaveTextContent('New investigation');
    expect(lineOne.lastElementChild?.contains(newCase)).toBe(true);
    expect(within(band()).getByTestId('case-filters')).toBeInTheDocument();
  });

  it('a reader without RCA write gets no New investigation', () => {
    actAs('production_accountant');
    stubList();
    renderList('/rca');
    expect(screen.queryByTestId('new-case')).toBeNull();
  });

  it('the cause-code chip sits in the band', async () => {
    stubList();
    renderList(`/rca?causeCodeId=${CAUSE_ID}`);
    expect(within(band()).getByTestId('case-cause-filter')).toBeInTheDocument();
    await waitFor(() => expect(within(band()).getByTestId('case-cause-filter')).toHaveTextContent('Cause: MECH-GEARBOX — Gearbox failure'));
  });

  it('a status choice goes to the URL', () => {
    stubList();
    renderList('/rca');
    fireEvent.change(within(band()).getByRole('combobox', { name: 'Status' }), { target: { value: 'Analysis' } });
    expect(where.current).toBe('/rca?status=Analysis');
  });

  it('filter race: a status and a priority chosen before the router shows the first (a transition) both reach the URL', () => {
    stubList();
    renderList('/rca');
    act(() => {
      fireEvent.change(within(band()).getByRole('combobox', { name: 'Status' }), { target: { value: 'Analysis' } });
      fireEvent.change(within(band()).getByRole('combobox', { name: 'Priority' }), { target: { value: 'High' } });
    });
    const params = new URLSearchParams(where.current.split('?')[1]);
    expect(params.get('status')).toBe('Analysis');
    expect(params.get('priority')).toBe('High');
  });

  it('filter race review: a status, a priority, then every status again in one transition keeps only the priority', () => {
    stubList();
    renderList('/rca');
    const status = within(band()).getByRole('combobox', { name: 'Status' });
    act(() => {
      fireEvent.change(status, { target: { value: 'Analysis' } });
      fireEvent.change(within(band()).getByRole('combobox', { name: 'Priority' }), { target: { value: 'High' } });
      fireEvent.change(status, { target: { value: 'all' } });
    });
    expect(where.current).toBe('/rca?priority=High');
  });

  it('on a phone the search and New investigation stay; line 2 is one button reading the filters', () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubList();
    renderList('/rca');
    expect(within(band()).getByRole('searchbox', { name: 'Search investigation titles' })).toBeVisible();
    expect(within(band()).getByTestId('new-case')).toBeVisible();
    const summary = within(band()).getByTestId('band-summary');
    expect(summary).toHaveTextContent('All statuses · All priorities · Any target date · Open and closed');
    expect(within(band()).queryByRole('combobox', { name: 'Status' })).toBeNull();
  });
});

describe('page 18: the Investigations card', () => {
  it('the counts sit in the head of the card, shorter words, still filters (ruling 7)', async () => {
    stubList();
    renderList('/rca');
    const counts = await within(card()).findByTestId('case-summary');
    expect(within(card()).getByRole('heading', { level: 2, name: 'Investigations' })).toHaveClass('sr-only');
    const names = within(counts).getAllByRole('button').map((button) => button.textContent);
    expect(names).toEqual(['All: 2', 'Closed: 1', 'Draft: 1', 'Overdue: 0', 'Open critical: 0']);
    expect(within(counts).getByRole('button', { name: 'All: 2' })).toHaveAttribute('aria-pressed', 'true');
    const closed = within(counts).getByRole('button', { name: 'Closed: 1' });
    expect(closed).toHaveAttribute('data-tone', 'success');
    expect(closed.querySelector('svg')).not.toBeNull();
    expect(within(counts).getByRole('button', { name: 'Open critical: 0' })).toHaveAttribute('data-tone', 'neutral');
    fireEvent.click(closed);
    expect(where.current).toBe('/rca?status=Closed');
  });

  it('one help button per card; the old ⓘ text is in the dialog (rulings 8, 9)', async () => {
    stubList();
    renderList('/rca');
    const help = within(card()).getByRole('button', { name: 'About this card: Investigations' });
    expect(screen.getAllByRole('button', { name: /^About this card/ })).toHaveLength(1);
    fireEvent.click(help);
    const dialog = await screen.findByRole('dialog', { name: 'About investigations' });
    expect(dialog).toHaveTextContent('Triggers only recommend an investigation; a person opens and closes it.');
  });

  it('status badges carry tone, glyph and word; Closure review is warning (ruling 10, Ask 3)', async () => {
    stubList();
    renderList('/rca');
    const closed = within(await rowOf('Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)')).getByText('Closed');
    expect(closed).toHaveAttribute('data-tone', 'success');
    expect(closed.querySelector('svg')).not.toBeNull();
    expect(within(await rowOf('Screen changer pressure spikes')).getByText('Closure review')).toHaveAttribute('data-tone', 'warning');
    const draft = within(await rowOf('Pelletiser cutter vibration 2026-10-24 (UI review test case)')).getByText('Draft');
    expect(draft).toHaveAttribute('data-tone', 'neutral');
    expect(draft.querySelector('svg')).toBeNull();
  });

  it('priority is one neutral badge; an empty priority reads "Not set" (ruling 11, Ask 3)', async () => {
    stubList();
    renderList('/rca');
    const draft = await rowOf('Pelletiser cutter vibration 2026-10-24 (UI review test case)');
    expect(within(draft).getByText('Not set')).toBeInTheDocument();
    expect(within(draft).queryByText('Medium')).toBeNull();
    const high = within(await rowOf('Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)')).getByText('High');
    expect(high).toHaveAttribute('data-tone', 'neutral');
  });

  it('action progress links the actions and shows the overdue count as a warning badge (ruling 12, Ask 4)', async () => {
    stubList();
    renderList('/rca');
    const cell = within(await rowOf('Screen changer pressure spikes')).getByTestId('case-actions');
    expect(cell).toHaveTextContent('1/3 done');
    expect(cell).not.toHaveClass('text-warning');
    const overdue = within(cell).getByText('1 overdue');
    expect(overdue).toHaveAttribute('data-tone', 'warning');
    expect(overdue.querySelector('svg')).not.toBeNull();
    const link = within(cell).getByRole('link', { name: '1/3 done' });
    // page 19 phase E: the progress lands on the investigation's Actions card
    expect(link).toHaveAttribute('href', `/rca/${REVIEW_ID}/actions#rca-actions`);
    fireEvent.click(link);
    expect(where.current).not.toBe(`/rca/${REVIEW_ID}`);
  });

  it('dates in the short plant form, the year only outside this plant year (ruling 13)', async () => {
    stubList();
    renderList('/rca');
    const closed = await rowOf('Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)');
    expect(within(closed).getByText('30 Nov')).toBeInTheDocument();
    expect(within(closed).getByText('18 Oct')).toBeInTheDocument();
    expect(within(closed).getByTestId('case-trigger')).toHaveTextContent('Stop 17 Oct 08:00');
    const review = await rowOf('Screen changer pressure spikes');
    expect(within(review).getByText('2 Dec 2025')).toBeInTheDocument();
    expect(within(review).getByTestId('case-trigger')).toHaveTextContent('Stop 30 Nov 2025 09:00');
  });

  it('a row still opens its investigation', async () => {
    stubList();
    renderList('/rca');
    fireEvent.click(await rowOf('Pelletiser cutter vibration 2026-10-24 (UI review test case)'));
    expect(where.current).toBe(`/rca/${DRAFT_ID}`);
  });

  it('on a phone each investigation is stacked lines, every fact kept (ruling 14)', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubList();
    renderList('/rca');
    const row = await rowOf('Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)');
    expect(within(table()).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Investigation']);
    expect(within(row).getByText('Closed')).toHaveAttribute('data-tone', 'success');
    expect(row).toHaveTextContent('Lead Farid');
    expect(row).toHaveTextContent('Target close 30 Nov');
    expect(row).toHaveTextContent('Opened 18 Oct');
    expect(within(row).getByRole('link', { name: 'Stop 17\u00a0Oct\u00a008:00' })).toHaveAttribute('href', '/events/e7');
    expect(tooWide(card())).toEqual([]);
    fireEvent.click(row);
    expect(where.current).toBe(`/rca/${CLOSED_ID}`);
  });
});

describe('page 18: empty and failed states (ruling 18) and the foot strip (ruling 19)', () => {
  it('no investigation and no filter: "No investigations yet." without Clear filters', async () => {
    stubList({ cases: [] });
    renderList('/rca');
    expect(await within(card()).findByText('No investigations yet.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  });

  it('no match with filters set: the old text and Clear filters', async () => {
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

  it('the foot strip hands on to Actions', () => {
    stubList();
    renderList('/rca');
    expect(screen.getByRole('link', { name: 'Next: Actions →' })).toHaveAttribute('href', '/rca?tab=actions');
  });
});
