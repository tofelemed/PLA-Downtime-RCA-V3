import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { CAUTION_ENTRY, DRAFT_ENTRY, entryWith, HDPE_ENTRY, HDPE_TITLE, jsonResponse, listOf, referenceReply, SHARED_LESSON, VERIFIED_ENTRY } from './knowledge-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
const downloads = vi.hoisted(() => [] as string[]);
vi.mock('@/features/rca/model/case-export', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/rca/model/case-export')>()),
  downloadText: (content: string) => downloads.push(content),
}));

const { RcaKnowledgePage } = await import('./rca-knowledge-page');

const ENTRIES_TEXT = 'Learning from closed investigations of this plant. Entries are written when an investigation closes; a reliability engineer or manager publishes them.';
const SHARED_TEXT = 'Lessons other plants of your organization shared. Check the fit (process, operating envelope, design) and use your own change control before copying a change.';
const NO_ENTRY_YET = 'No knowledge entry yet: entries are written when an investigation closes.';
const NO_MATCH = 'No entry matches these filters.';

let entries: RcaKnowledgeView[];
let failList: boolean;
let exportPages: number;
let calls: URL[];

function reply(url: URL): Response {
  if (url.pathname === '/api/v2/rca-knowledge/shared') return jsonResponse(200, listOf([SHARED_LESSON]));
  if (url.pathname === '/api/v2/rca-knowledge') {
    if (failList) return jsonResponse(500, { message: 'boom' });
    if (url.searchParams.get('limit') === '100' && exportPages > 0) {
      const page = Array.from({ length: 100 }, (_, i) => entryWith(`x${calls.length}-${i}`, {}));
      return jsonResponse(200, listOf(page, 'next'));
    }
    return jsonResponse(200, listOf(entries));
  }
  return referenceReply(url.pathname) ?? jsonResponse(200, listOf([]));
}

function LocationProbe() {
  const location = useLocation();
  const state = location.state as { knowledgeSearch?: string } | null;
  return <output data-testid="location" data-path={location.pathname} data-search={location.search} data-knowledge-search={state?.knowledgeSearch ?? ''} />;
}

function renderAt(search = '') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/rca-knowledge-base${search}`]}>
        <Routes>
          <Route path="/rca-knowledge-base" element={<><RcaKnowledgePage /><LocationProbe /></>} />
          <Route path="/rca-knowledge-base/:entryId" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const location = () => screen.getByTestId('location');
const listCalls = () => calls.filter((url) => url.pathname === '/api/v2/rca-knowledge');

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

beforeEach(() => {
  entries = [HDPE_ENTRY, VERIFIED_ENTRY, CAUTION_ENTRY, DRAFT_ENTRY];
  failList = false;
  exportPages = 0;
  calls = [];
  downloads.length = 0;
  viewport(1440);
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    return reply(url);
  }));
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
});
afterEach(() => vi.unstubAllGlobals());

describe('page 24: header, views and band', () => {
  it('header: one h1 "Knowledge base" after the eyebrow "Asset reliability"; Export CSV is not in the header', async () => {
    renderAt();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(h1.textContent).toBe('Knowledge base');
    expect(h1.previousElementSibling?.textContent).toBe('Asset reliability');
    expect(within(h1.closest('header') as HTMLElement).queryByRole('button', { name: 'Export CSV' })).toBeNull();
    expect(await screen.findByText(HDPE_TITLE)).toBeInTheDocument();
  });

  it('views row: Entries is current with the foot strip to From other plants; the shared view has no band and no foot strip', async () => {
    const view = renderAt();
    const nav = screen.getByRole('navigation', { name: 'Knowledge base views' });
    expect(within(nav).getByRole('link', { name: 'Entries' }).getAttribute('aria-current')).toBe('page');
    expect(within(nav).getByRole('link', { name: 'From other plants' }).getAttribute('href')).toContain('view=shared');
    expect(screen.getByRole('link', { name: 'Next: From other plants →' }).getAttribute('href')).toContain('view=shared');
    view.unmount();
    renderAt('?view=shared');
    expect(await screen.findByTestId('shared-lesson')).toBeInTheDocument();
    expect(screen.queryByTestId('knowledge-filters')).toBeNull();
    expect(screen.queryByTestId('knowledge-foot-strip')).toBeNull();
  });

  it('band: search, Unit, Asset, Reason code and State unlabelled on screen; Export CSV ends line 1; State shows its whole option', async () => {
    renderAt();
    const band = screen.getByRole('group', { name: 'Knowledge base filters' });
    expect(band.getAttribute('data-testid')).toBe('knowledge-filters');
    expect(within(band).getByRole('searchbox', { name: 'Search knowledge entries' })).toBeInTheDocument();
    for (const name of ['Unit', 'Asset', 'Reason code', 'State']) expect(within(band).getByRole('combobox', { name })).toBeInTheDocument();
    for (const node of within(band).queryAllByText(/^(Unit|Asset|Reason code|State|Search)$/)) expect(node.className).toContain('sr-only');
    const line1 = band.querySelector('[data-band-line="1"]') as HTMLElement;
    const controls = within(line1).getAllByRole('button');
    expect(controls[controls.length - 1].textContent).toContain('Export CSV');
    const state = within(band).getByRole('combobox', { name: 'State' }) as HTMLSelectElement;
    expect(state.selectedOptions[0].textContent).toBe('Published and unpublished');
    expect(state.className).not.toMatch(/truncate|ellipsis/);
    expect(state.className).toMatch(/sm:w-/);
  });

  it('phone band: one button reads the scope; its sheet holds the search, the selects and Export CSV', async () => {
    viewport(390);
    const view = renderAt();
    expect(screen.getByTestId('band-summary').textContent).toContain('All units · Published and unpublished');
    view.unmount();
    renderAt('?q=gearbox&unitId=u1');
    await waitFor(() => expect(screen.getByTestId('band-summary').textContent).toContain('HDPE Extruder 1 · Published and unpublished · “gearbox”'));
    fireEvent.click(screen.getByTestId('band-summary'));
    const sheet = await screen.findByTestId('knowledge-filters-sheet');
    expect(within(sheet).getByRole('searchbox', { name: 'Search knowledge entries' })).toBeInTheDocument();
    for (const name of ['Unit', 'Asset', 'Reason code', 'State']) expect(within(sheet).getByRole('combobox', { name })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: /Export CSV/ })).toBeInTheDocument();
  });

  it('Ask A2: the asset filter sends and keeps assetId; another unit clears an asset of the first unit', async () => {
    renderAt();
    await screen.findByRole('option', { name: 'Main drive and gearbox' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Asset' }), { target: { value: 'a1' } });
    await waitFor(() => expect(location().getAttribute('data-search')).toContain('assetId=a1'));
    await waitFor(() => expect(listCalls().some((url) => url.searchParams.get('assetId') === 'a1')).toBe(true));
    fireEvent.change(screen.getByRole('combobox', { name: 'Unit' }), { target: { value: 'u2' } });
    await waitFor(() => expect(location().getAttribute('data-search')).toBe('?unitId=u2'));
  });

  it('filter race: an asset and the state chosen before the router shows the first (a transition) both reach the URL', async () => {
    renderAt();
    await screen.findByRole('option', { name: 'Main drive and gearbox' });
    const state = screen.getByRole('combobox', { name: 'State' }) as HTMLSelectElement;
    const published = Array.from(state.options).map((option) => option.value).find((value) => value !== state.value) ?? '';
    act(() => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Asset' }), { target: { value: 'a1' } });
      fireEvent.change(state, { target: { value: published } });
    });
    await waitFor(() => expect(location().getAttribute('data-search')).toContain(`published=${published}`));
    expect(location().getAttribute('data-search')).toContain('assetId=a1');
  });

  it('filter race review: an asset and then another unit in one transition drop the asset of the first unit', async () => {
    renderAt();
    await screen.findByRole('option', { name: 'Main drive and gearbox' });
    act(() => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Asset' }), { target: { value: 'a1' } });
      fireEvent.change(screen.getByRole('combobox', { name: 'Unit' }), { target: { value: 'u2' } });
    });
    await waitFor(() => expect(location().getAttribute('data-search')).toBe('?unitId=u2'));
  });
});

describe('page 24: cards and list', () => {
  it('one help button per card, titled in the help with the old ⓘ texts word for word', async () => {
    const view = renderAt();
    await screen.findByText(HDPE_TITLE);
    expect(screen.getAllByRole('button', { name: /^About this card: / }).map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Knowledge entries']);
    expect(screen.queryByRole('button', { name: 'About Entries' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Knowledge entries' }));
    const dialog = await screen.findByRole('dialog', { name: 'About knowledge entries' });
    expect(dialog.textContent).toContain(ENTRIES_TEXT);
    view.unmount();
    renderAt('?view=shared');
    fireEvent.click(await screen.findByRole('button', { name: 'About this card: Lessons from other plants' }));
    expect((await screen.findByRole('dialog', { name: 'About lessons from other plants' })).textContent).toContain(SHARED_TEXT);
  });

  it('columns: Entry, Lesson, Record quality, State, Unit, Asset, Helpful, Closed; lesson and state badges from the tone maps', async () => {
    renderAt();
    await screen.findByText(HDPE_TITLE);
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Entry', 'Lesson', 'Record quality', 'State', 'Unit', 'Asset', 'Helpful', 'Closed']);
    const lessons = screen.getAllByTestId('knowledge-lesson-status').map((badge) => [badge.textContent, badge.getAttribute('data-tone')]);
    expect(lessons).toEqual([['Not verified', 'neutral'], ['Verified practice', 'success'], ['Caution: not effective', 'warning'], ['Not verified', 'neutral']]);
    const score = screen.getAllByTestId('quality-score')[0];
    expect(score.textContent).toBe('90 / 100');
    expect(score.hasAttribute('data-tone')).toBe(false);
    const states = screen.getAllByTestId('knowledge-publication').map((badge) => [badge.textContent, badge.getAttribute('data-tone')]);
    expect(states[0]).toEqual(['Published', 'info']);
    expect(states[3]).toEqual(['Unpublished', 'neutral']);
    expect(screen.getAllByText('18 Oct 2026').length).toBeGreaterThan(0);
  });

  it('ruling 12: no Unit column while one unit is chosen; the Asset column stays under an asset filter', async () => {
    const view = renderAt('?unitId=u1');
    await screen.findByText(HDPE_TITLE);
    expect(screen.queryByRole('columnheader', { name: 'Unit' })).toBeNull();
    view.unmount();
    renderAt('?assetId=a1');
    await screen.findByText(HDPE_TITLE);
    expect(screen.getByRole('columnheader', { name: 'Asset' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Unit' })).toBeInTheDocument();
  });

  it('stacked rows below 640 px keep every fact; Enter on a row opens the entry', async () => {
    viewport(390);
    renderAt();
    await screen.findAllByTestId('knowledge-stacked');
    const first = screen.getAllByTestId('knowledge-stacked')[0];
    for (const text of [HDPE_TITLE, 'Not verified', 'Record quality 90 / 100', 'Published', 'Helpful 1', 'HDPE Extruder 1', 'Main drive and gearbox', 'Closed 18 Oct 2026']) {
      expect(first.textContent).toContain(text);
    }
    fireEvent.keyDown(first.closest('tr') as HTMLElement, { key: 'Enter' });
    await waitFor(() => expect(location().getAttribute('data-path')).toBe('/rca-knowledge-base/k1'));
  });
});

describe('page 24: empty, errors, navigation and export', () => {
  it('ruling 14: the empty list says its cause; Clear filters only when filtered, and it empties the URL', async () => {
    entries = [];
    const view = renderAt();
    expect(await screen.findByText(NO_ENTRY_YET)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
    expect(screen.queryByText('No entries')).toBeNull();
    view.unmount();
    renderAt('?q=coupling');
    expect(await screen.findByText(NO_MATCH)).toBeInTheDocument();
    expect(screen.queryByText(NO_ENTRY_YET)).toBeNull();
    expect(screen.queryByText('No entries')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(location().getAttribute('data-search')).toBe(''));
  });

  it('a failed list shows its error and Retry, never an empty text', async () => {
    failList = true;
    renderAt('?q=coupling');
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.queryByText(NO_MATCH)).toBeNull();
    expect(screen.queryByText(NO_ENTRY_YET)).toBeNull();
  });

  it('ruling 20: a row carries the list filters to the entry', async () => {
    renderAt('?published=unpublished');
    fireEvent.click(await screen.findByText(HDPE_TITLE));
    await waitFor(() => expect(location().getAttribute('data-path')).toBe('/rca-knowledge-base/k1'));
    expect(location().getAttribute('data-knowledge-search')).toBe('?published=unpublished');
  });

  it('Ask A1: the CSV has a Lesson column after Root cause and "Record quality"; the HDPE-TRAIN lesson reads "Not verified"', async () => {
    renderAt();
    await screen.findByText(HDPE_TITLE);
    fireEvent.click(screen.getByRole('button', { name: /Export CSV/ }));
    await waitFor(() => expect(downloads).toHaveLength(1));
    const [header, first] = downloads[0].split('\n');
    expect(header.split(',').map((cell) => cell.replace(/"/g, ''))).toEqual([
      'Title', 'Problem', 'Root cause', 'Lesson', 'Recommendations', 'Unit', 'Asset', 'Record quality', 'Published', 'Helpful', 'Not helpful', 'Closed at (UTC)',
    ]);
    expect(first).toContain('"Not verified"');
  });

  it('ruling 5: a cut export says so inside the band', async () => {
    exportPages = 1;
    renderAt();
    await screen.findByText(HDPE_TITLE);
    fireEvent.click(screen.getByRole('button', { name: /Export CSV/ }));
    const band = screen.getByRole('group', { name: 'Knowledge base filters' });
    expect(await within(band).findByText('Exported the first 2,000 entries; narrow the filters for the rest.')).toBeInTheDocument();
  });

  it('UI review 24.1: with no matching entry, Export CSV writes no file and says why inside the band', async () => {
    entries = [];
    renderAt();
    await screen.findByText(NO_ENTRY_YET);
    fireEvent.click(screen.getByRole('button', { name: /Export CSV/ }));
    const band = screen.getByRole('group', { name: 'Knowledge base filters' });
    expect(await within(band).findByText('No entry matches these filters, so there is nothing to export.')).toBeInTheDocument();
    expect(downloads).toHaveLength(0);
  });
});
