import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { CAUTION_ENTRY, DRAFT_ENTRY, entryWith, HDPE_ENTRY, HDPE_TITLE, jsonResponse, listOf, referenceReply, SHARED_LESSON, VERIFIED_ENTRY } from './knowledge-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
const plant = vi.hoisted(() => ({ selection: null as { unit?: { id: string } } | null }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: plant.selection }) }));
const downloads = vi.hoisted(() => [] as string[]);
vi.mock('@/features/rca/model/case-export', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/rca/model/case-export')>()),
  downloadText: (content: string) => downloads.push(content),
}));

const { RcaKnowledgePage } = await import('./rca-knowledge-page');

const ENTRIES_TEXT = 'Written, unpublished, from the investigation’s own record when an investigation of this plant closes';
const SHARED_TEXT = 'Published entries a manager approver of another plant of your organization shared';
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
  plant.selection = null;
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

const entriesCard = () => screen.getByRole('region', { name: 'Knowledge entries' });

describe('page 24: header, views and card head', () => {
  it('header: one h1 "Knowledge base" after the eyebrow "Reliability"; the views top right; Export CSV is not in the header', async () => {
    renderAt();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(h1.textContent).toBe('Knowledge base');
    expect(h1.previousElementSibling?.textContent).toBe('Reliability');
    const header = h1.closest('header') as HTMLElement;
    expect(within(header).getByRole('navigation', { name: 'Knowledge base views' })).toBeInTheDocument();
    expect(within(header).queryByRole('button', { name: 'Export CSV' })).toBeNull();
    expect(await screen.findByText(HDPE_TITLE)).toBeInTheDocument();
  });

  it('views: Entries is current, no foot strip; the shared view has no filters', async () => {
    const view = renderAt();
    const nav = screen.getByRole('navigation', { name: 'Knowledge base views' });
    expect(within(nav).getByRole('link', { name: 'Entries' }).getAttribute('aria-current')).toBe('page');
    expect(within(nav).getByRole('link', { name: 'From other plants' }).getAttribute('href')).toContain('view=shared');
    expect(screen.queryByTestId('knowledge-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
    view.unmount();
    renderAt('?view=shared');
    expect(await screen.findByText(SHARED_LESSON.title)).toBeInTheDocument();
    expect(screen.queryByTestId('knowledge-filters')).toBeNull();
  });

  it('card head: search first, then Asset, Reason code and State unlabelled on screen, no Unit field; Export CSV is the card\'s grey button', async () => {
    renderAt();
    const filters = within(entriesCard()).getByRole('group', { name: 'Knowledge base filters' });
    expect(filters.getAttribute('data-testid')).toBe('knowledge-filters');
    const fields = [within(filters).getByRole('searchbox', { name: 'Search knowledge entries' }), ...['Asset', 'Reason code', 'State'].map((name) => within(filters).getByRole('combobox', { name }))];
    fields.slice(1).forEach((field, i) => expect(fields[i].compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
    expect(within(filters).queryByRole('combobox', { name: 'Unit' })).toBeNull();
    for (const node of within(filters).queryAllByText(/^(Asset|Reason code|State|Search)$/)) expect(node.className).toContain('sr-only');
    const state = within(filters).getByRole('combobox', { name: 'State' }) as HTMLSelectElement;
    expect(state.selectedOptions[0].textContent).toBe('Published and unpublished');
    const exportButton = within(entriesCard()).getByRole('button', { name: 'Export CSV' });
    expect(exportButton.className).toContain('bg-surface-raised');
  });

  it('owner P03 D3: the header unit is sent as unitId, its assets only are offered, and an asset of another unit is not applied', async () => {
    plant.selection = { unit: { id: 'u2' } };
    renderAt('?assetId=a1');
    await waitFor(() => expect(listCalls().some((url) => url.searchParams.get('unitId') === 'u2')).toBe(true));
    await screen.findByRole('option', { name: 'Reactor agitator' });
    expect(screen.queryByRole('option', { name: 'Main drive and gearbox' })).toBeNull();
    await waitFor(() => expect(listCalls().at(-1)?.searchParams.get('assetId')).toBeNull());
    expect(location().getAttribute('data-search')).toBe('?assetId=a1');
  });

  it('Ask A2: the asset filter sends and keeps assetId; an old ?unitId= is not read (the header holds the unit)', async () => {
    renderAt('?unitId=u2');
    await screen.findByRole('option', { name: 'Main drive and gearbox' });
    expect(listCalls().every((url) => !url.searchParams.has('unitId'))).toBe(true);
    fireEvent.change(screen.getByRole('combobox', { name: 'Asset' }), { target: { value: 'a1' } });
    await waitFor(() => expect(location().getAttribute('data-search')).toContain('assetId=a1'));
    await waitFor(() => expect(listCalls().some((url) => url.searchParams.get('assetId') === 'a1')).toBe(true));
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
});

describe('page 24: cards and list', () => {
  it('one "?" per card: the data basis and rules only', async () => {
    const view = renderAt();
    await screen.findByText(HDPE_TITLE);
    expect(screen.getAllByRole('button', { name: /^About this card: / }).map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Knowledge entries']);
    expect(screen.queryByRole('button', { name: 'About Entries' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Knowledge entries' }));
    const dialog = await screen.findByRole('dialog', { name: 'About knowledge entries' });
    expect(dialog.textContent).toContain(ENTRIES_TEXT);
    expect(dialog.textContent).not.toMatch(/Columns|Filters|When the list is empty/);
    view.unmount();
    renderAt('?view=shared');
    fireEvent.click(await screen.findByRole('button', { name: 'About this card: Lessons from other plants' }));
    expect((await screen.findByRole('dialog', { name: 'About lessons from other plants' })).textContent).toContain(SHARED_TEXT);
  });

  it('columns: one value per cell, the root cause its own column; lesson and state badges from the tone maps', async () => {
    renderAt();
    await screen.findByText(HDPE_TITLE);
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Entry', 'Root cause', 'Lesson', 'Record quality', 'State', 'Unit', 'Asset', 'Helpful', 'Closed']);
    const firstRow = screen.getAllByRole('row')[1];
    const entryCell = within(firstRow).getAllByRole('cell')[0].textContent ?? '';
    expect(entryCell).toContain(HDPE_TITLE);
    expect(entryCell).not.toContain(HDPE_ENTRY.rootCause ?? '-');
    expect(within(firstRow).getAllByRole('cell')[1].textContent).toBe(HDPE_ENTRY.rootCause);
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

  it('ruling 12: no Unit column while the header names one unit; the Asset column stays under an asset filter', async () => {
    plant.selection = { unit: { id: 'u1' } };
    const view = renderAt();
    await screen.findByText(HDPE_TITLE);
    expect(screen.queryByRole('columnheader', { name: 'Unit' })).toBeNull();
    view.unmount();
    plant.selection = null;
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

  it('ruling 5: a cut export says so in the card\'s one "!"', async () => {
    exportPages = 1;
    renderAt();
    await screen.findByText(HDPE_TITLE);
    fireEvent.click(screen.getByRole('button', { name: /Export CSV/ }));
    const notice = await within(entriesCard()).findByTestId('knowledge-export-note');
    expect(notice.getAttribute('aria-label')).toBe('Exported the first 2,000 entries; narrow the filters for the rest.');
  });

  it('UI review 24.1: with no matching entry, Export CSV writes no file and says why in the card\'s "!"', async () => {
    entries = [];
    renderAt();
    await screen.findByText(NO_ENTRY_YET);
    fireEvent.click(screen.getByRole('button', { name: /Export CSV/ }));
    const notice = await within(entriesCard()).findByTestId('knowledge-export-note');
    expect(notice.getAttribute('aria-label')).toBe('No entry matches these filters, so there is nothing to export.');
    expect(downloads).toHaveLength(0);
  });

  it('the shared view: one value per cell; the whole row opens the lesson in a dialog', async () => {
    renderAt('?view=shared');
    const title = await screen.findByText(SHARED_LESSON.title);
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Lesson', 'Status', 'Plant', 'Failure mode', 'Equipment', 'Shared']);
    fireEvent.click(title);
    const dialog = await screen.findByRole('dialog', { name: SHARED_LESSON.title });
    for (const text of ['Plant B · Shared 10 Oct 2026', 'Seal leaks within a week', 'Wrong elastomer', 'Use FFKM', 'Caution: not effective']) expect(dialog.textContent).toContain(text);
  });
});
