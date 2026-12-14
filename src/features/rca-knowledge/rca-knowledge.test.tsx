import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { RcaKnowledgeSimilarView, RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { actAs } from '@/test/acting-user';
import { canPublishKnowledge, canShareKnowledge, EMPTY_FILTERS, filtersFromParams, paramsFromFilters, toKnowledgeQuery } from './model/knowledge-filters';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { RcaKnowledgePage } = await import('./rca-knowledge-page');
const { KnowledgeEntryPage } = await import('./knowledge-entry-page');

/** The entry page at `/rca-knowledge-base/k1` (its commands sit in the header, the cards below). */
const ENTRY_PAGE = (
  <Routes>
    <Route path="/rca-knowledge-base/:entryId" element={<KnowledgeEntryPage />} />
  </Routes>
);
const ENTRY_PATH = '/rca-knowledge-base/k1';
const { SimilarKnowledgePanel } = await import('./similar-knowledge-panel');

interface Call {
  method: string;
  url: URL;
  body: Record<string, unknown> | null;
  headers: Headers;
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const list = (items: unknown[]) => ({ items, nextCursor: null, asOf: '2026-10-12T00:00:00Z', scope: { tenantId: 'tenant-a' } });

const ENTRY: RcaKnowledgeView = {
  id: 'k1', rowVersion: 3, title: 'Extruder coupling failures', description: 'Trips on vibration', problemStatement: null,
  rootCause: 'Coupling misalignment', rootCauseCategory: null, category: null, unitId: 'u1', unitName: 'Extruder line',
  assetId: 'a1', assetName: 'Extruder', rcaId: 'c1', caseTitle: 'Extruder coupling failures', caseStatus: 'Closed',
  recommendations: ['Align the coupling'], actionsSummary: { recommendations: 1, actions: 2, done: 1, cancelled: 0 },
  helpfulCount: 2, notHelpfulCount: 0, myVote: null, isPublished: false, publishedAt: null, publishedBy: null, author: 'u-9',
  closedAt: '2026-10-01T00:00:00Z', createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z', qualityScore: 77,
  quality: [{ factor: 'rootCause', points: 30, max: 30 }, { factor: 'feedback', points: 10, max: 10 }],
  caseEffectiveness: 'effective', lessonStatus: 'verified_practice', failureMode: 'Coupling misalignment',
  shareScope: 'tenant', sharedAt: null,
};

/** The entry for its own read; every other read (failure dictionary, member directory) is an empty list. */
const entryOr = (call: { url: URL }) => (call.url.pathname === '/api/v2/rca-knowledge/k1' ? json(200, ENTRY) : json(200, list([])));

describe('model', () => {
  it('maps the filter bar to the server query and leaves "all" out', () => {
    expect(toKnowledgeQuery(EMPTY_FILTERS, '  ')).toEqual({ q: undefined, unitId: undefined, reasonCodeId: undefined, published: undefined });
    expect(toKnowledgeQuery({ text: 'x', unitId: 'u1', assetId: 'all', reasonCodeId: 'r1', published: 'unpublished' }, ' seal ')).toEqual({
      q: 'seal', unitId: 'u1', reasonCodeId: 'r1', published: false,
    });
  });

  it('lets RCA writers (and global admins) publish, nobody else', () => {
    expect(canPublishKnowledge(['reliability_engineer'])).toBe(true);
    expect(canPublishKnowledge(['TenantAdmin', 'manager_approver'])).toBe(true);
    expect(canPublishKnowledge(['SuperAdmin'])).toBe(true);
    expect(canPublishKnowledge(['Engineer', 'production_engineer'])).toBe(false);
    expect(canPublishKnowledge(['Operator', 'operator'])).toBe(false);
  });

  it('CA9: only a manager approver (or a global admin) shares lessons with other plants', () => {
    expect(canShareKnowledge(['manager_approver'])).toBe(true);
    expect(canShareKnowledge(['SuperAdmin'])).toBe(true);
    expect(canShareKnowledge(['reliability_engineer'])).toBe(false);
  });
});

describe('RCA knowledge base v2 screen', () => {
  let calls: Call[];
  let reply: (call: Call) => Response;
  let client: QueryClient;
  const wrap = (node: ReactNode, entry = '/rca-knowledge-base') =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[entry]}>{node}</MemoryRouter>
      </QueryClientProvider>,
    );

  beforeEach(() => {
    calls = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      const call = { method: init.method ?? 'GET', url: new URL(url), body: init.body ? JSON.parse(String(init.body)) : null, headers: new Headers(init.headers) };
      calls.push(call);
      return reply(call);
    }));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  const knowledgeCalls = () => calls.filter((call) => call.url.pathname === '/api/v2/rca-knowledge');

  it('maps the URL filters both ways (Back and links keep them)', () => {
    const state = filtersFromParams(new URLSearchParams('q=seal&published=published&unitId=all'));
    expect(state).toEqual({ text: 'seal', unitId: 'all', assetId: 'all', reasonCodeId: 'all', published: 'published' });
    expect(paramsFromFilters(state)).toEqual({ q: 'seal', published: 'published' });
  });

  it('lists server pages and sends the search text to the server (no browser filtering)', async () => {
    reply = (call) => json(200, list(call.url.pathname === '/api/v2/rca-knowledge' ? [ENTRY] : []));
    wrap(<RcaKnowledgePage />);
    expect(await screen.findByText('Extruder coupling failures')).toBeTruthy();
    // the column says "Record quality" (QA L11), so the badge carries the score only
    expect(screen.getByRole('columnheader', { name: 'Record quality' })).toBeInTheDocument();
    expect(screen.getByTestId('quality-score').textContent).toBe('77 / 100');
    expect(knowledgeCalls()[0].url.searchParams.get('limit')).toBe('20');
    fireEvent.change(screen.getByLabelText('Search knowledge entries'), { target: { value: 'coupling' } });
    await waitFor(() => expect(knowledgeCalls().some((call) => call.url.searchParams.get('q') === 'coupling')).toBe(true));
  });

  it('page 24: no paragraph on the page; one Knowledge entries card with its help and its filters and Export CSV in its head', async () => {
    reply = (call) => json(200, list(call.url.pathname === '/api/v2/rca-knowledge' ? [ENTRY] : []));
    wrap(<RcaKnowledgePage />);
    expect(await screen.findByText('Extruder coupling failures')).toBeTruthy();
    expect(screen.queryByText(/Learning from closed investigations/)).toBeNull();
    expect(screen.queryByText(/Check the fit/)).toBeNull();
    const card = screen.getByRole('region', { name: 'Knowledge entries' });
    expect(card.className).toContain('bg-card');
    const filters = within(card).getByRole('group', { name: 'Knowledge base filters' });
    expect(within(card).getByRole('button', { name: /Export CSV/ })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'About this card: Knowledge entries' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'From other plants' })).toBeInTheDocument();
    expect(screen.getByTestId('knowledge-filters')).toBe(filters);
    for (const name of ['Asset', 'Reason code', 'State']) expect(within(filters).getByRole('combobox', { name })).toBeInTheDocument();
  });

  it('page 24: an empty list without filters says no entry is written yet (not "No data for these dates")', async () => {
    reply = () => json(200, list([]));
    wrap(<RcaKnowledgePage />);
    expect(await screen.findByText('No knowledge entry yet: entries are written when an investigation closes.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
    expect(screen.queryByText('No data for these dates')).toBeNull();
  });

  it('shows the score breakdown at once, votes once and publishes with If-Match', async () => {
    reply = (call) => {
      if (call.method === 'POST') return json(200, { ...ENTRY, rowVersion: 4, isPublished: true, myVote: 'helpful', helpfulCount: 3 });
      return entryOr(call);
    };
    actAs('reliability_engineer');
    wrap(ENTRY_PAGE, ENTRY_PATH);
    expect((await screen.findByTestId('quality-breakdown')).textContent).toContain('30 / 30');
    expect(screen.queryByRole('button', { name: 'Quality' })).toBeNull();
    expect(screen.queryByText('How the server scored this entry.')).toBeNull();
    expect(screen.getByRole('button', { name: 'About this card: Record quality' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Helpful/ }));
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/votes'))).toBe(true));
    const vote = calls.find((call) => call.url.pathname.endsWith('/votes'));
    expect(vote?.body).toEqual({ helpful: true });
    expect(vote?.headers.get('Idempotency-Key')).toBeTruthy();
    fireEvent.click(screen.getByTestId('knowledge-publish'));
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/publish'))).toBe(true));
    const publish = calls.find((call) => call.url.pathname.endsWith('/publish'));
    expect(publish?.headers.get('If-Match')).toBe('"3"');
  });

  it('CA9: shows the lesson status and shares a published lesson with If-Match', async () => {
    const published = { ...ENTRY, isPublished: true };
    reply = (call) => {
      if (call.method === 'POST') return json(200, { ...published, rowVersion: 4, shareScope: 'organization' });
      return call.url.pathname === '/api/v2/rca-knowledge/k1' ? json(200, published) : json(200, list([]));
    };
    actAs('manager_approver');
    wrap(ENTRY_PAGE, ENTRY_PATH);
    expect((await screen.findByTestId('knowledge-lesson-status')).textContent).toBe('Verified practice');
    fireEvent.click(screen.getByTestId('knowledge-share'));
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/share'))).toBe(true));
    const share = calls.find((call) => call.url.pathname.endsWith('/share'));
    expect(share?.headers.get('If-Match')).toBe('"3"');
    expect(share?.headers.get('Idempotency-Key')).toBeTruthy();
  });

  it('CA9: an unpublished lesson cannot be shared yet', async () => {
    reply = entryOr;
    actAs('manager_approver');
    wrap(ENTRY_PAGE, ENTRY_PATH);
    expect(((await screen.findByTestId('knowledge-share')) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Publish the entry first: only published entries can be shared.')).toBeTruthy();
  });

  it('CA9: lists the lessons other plants shared, read-only, with their status', async () => {
    const lesson = {
      id: 's1', sourcePlant: 'Plant B', title: 'Seal material trial failed', problemStatement: null, rootCause: 'Wrong elastomer',
      recommendations: ['Use FFKM'], failureMode: 'Seal leak', equipmentCategory: null, lessonStatus: 'caution', sharedAt: '2026-10-10T08:00:00Z',
    };
    reply = (call) => (call.url.pathname.endsWith('/shared') ? json(200, list([lesson])) : json(200, list([])));
    wrap(<RcaKnowledgePage />, '/rca-knowledge-base?view=shared');
    const row = (await screen.findByText('Seal material trial failed')).closest('tr') as HTMLElement;
    expect(row.textContent).toContain('Plant B');
    expect(row.textContent).toContain('Caution: not effective');
    fireEvent.click(row);
    expect((await screen.findByTestId('shared-lesson')).textContent).toContain('Wrong elastomer');
  });

  it('blocks publish for an engineer (reason on hover) and every write for a viewer', async () => {
    reply = entryOr;
    actAs('Engineer');
    const first = wrap(ENTRY_PAGE, ENTRY_PATH);
    expect(await screen.findByTestId('knowledge-detail')).toBeTruthy();
    expect((screen.getByTestId('knowledge-publish') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: /^Helpful/ })).toBeTruthy();
    expect(screen.getByText('Only reliability engineers and manager approvers publish entries.')).toBeTruthy();
    first.unmount();
    actAs('viewer');
    wrap(ENTRY_PAGE, ENTRY_PATH);
    expect(await screen.findByTestId('knowledge-detail')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Helpful/ })).toBeNull();
    expect((screen.getByTestId('knowledge-publish') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('knowledge-share') as HTMLButtonElement).disabled).toBe(true);
  });

  it('lists similar past RCAs of an event on the shared table, what matched in words, the whole row opening the entry', async () => {
    const similar: RcaKnowledgeSimilarView = { ...ENTRY, matchedOn: ['asset', 'reason'], relevance: 5 };
    reply = () => json(200, [similar]);
    wrap(<SimilarKnowledgePanel eventId="e1" />);
    const link = await screen.findByRole('link', { name: 'Extruder coupling failures' });
    expect(link.getAttribute('href')).toBe('/rca-knowledge-base/k1');
    // one value per cell: what matched in words, no codes
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Entry', 'Matched on', 'Record quality']);
    expect(screen.getByText('Same asset, same reason').tagName).toBe('TD');
    expect(calls[0].url.pathname).toBe('/api/v2/rca-knowledge/similar');
    expect(calls[0].url.searchParams.get('eventId')).toBe('e1');
    // the default (the event page) keeps its own heading and region, and shows no lesson badge
    expect(screen.getByRole('heading', { level: 4, name: 'Similar past investigations' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Similar past investigations' })).toBeInTheDocument();
    expect(screen.queryByTestId('knowledge-lesson-status')).toBeNull();
  });

  it('page 20 opt-ins: no heading of its own, the lesson badge, and its own empty text', async () => {
    const similar: RcaKnowledgeSimilarView = { ...ENTRY, matchedOn: ['failure_mode'], relevance: 4 };
    reply = () => json(200, [similar]);
    const { unmount } = wrap(<SimilarKnowledgePanel eventId="e1" headingHidden showLesson emptyText="No similar past investigation found." />);
    expect(await screen.findByRole('link', { name: 'Extruder coupling failures' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Similar past investigations' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Similar past investigations' })).toBeNull();
    expect(screen.getByTestId('knowledge-lesson-status')).toHaveTextContent('Verified practice');
    expect(screen.getByTestId('quality-score')).toHaveTextContent('77 / 100');
    expect(screen.getByTestId('quality-score')).not.toHaveAttribute('data-tone');
    unmount();
    reply = () => json(200, []);
    wrap(<SimilarKnowledgePanel eventId="e2" headingHidden emptyText="No similar past investigation found." />);
    expect(await screen.findByText('No similar past investigation found.')).toBeInTheDocument();
    // page 20 keeps the empty-state block with its icon
    expect(screen.getByTestId('similar-knowledge').querySelector('svg')).not.toBeNull();
  });

  it('page 30 opt-in: the empty result as one muted line; an error keeps Retry', async () => {
    reply = () => json(200, []);
    const { unmount } = wrap(<SimilarKnowledgePanel eventId="e3" headingHidden emptyText="No similar past investigation found." quietEmpty />);
    const line = await screen.findByText('No similar past investigation found.');
    expect(line.tagName).toBe('P');
    expect(line).toHaveClass('text-sm', 'text-muted-foreground');
    expect(screen.getByTestId('similar-knowledge').querySelector('svg')).toBeNull();
    unmount();
    reply = () => json(500, { code: 'INTERNAL', message: 'boom' });
    wrap(<SimilarKnowledgePanel eventId="e4" headingHidden emptyText="No similar past investigation found." quietEmpty />);
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText('No similar past investigation found.')).toBeNull();
  });
});
