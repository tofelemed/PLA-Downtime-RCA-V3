import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { actAs } from '@/test/acting-user';
import { entryWith, HDPE_ENTRY, HDPE_TITLE, jsonResponse, listOf, MEMBERS, referenceReply } from './knowledge-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { KnowledgeEntryPage } = await import('./knowledge-entry-page');

interface Call {
  method: string;
  url: URL;
  body: unknown;
  headers: Headers;
}

let entry: RcaKnowledgeView;
let entryStatus: number;
let neighbours: { newer: RcaKnowledgeView[]; older: RcaKnowledgeView[] };
let calls: Call[];

function knowledgeList(url: URL): Response {
  if (url.searchParams.get('limit') !== '1') return jsonResponse(200, listOf([entry, ...neighbours.newer, ...neighbours.older]));
  return jsonResponse(200, listOf(url.searchParams.has('from') ? neighbours.newer : neighbours.older));
}

function reply(call: Call): Response {
  const { pathname } = call.url;
  if (call.method === 'POST') return jsonResponse(200, { ...entry, rowVersion: entry.rowVersion + 1 });
  if (pathname === '/api/v2/rca-knowledge/k1') return entryStatus === 200 ? jsonResponse(200, entry) : jsonResponse(entryStatus, { message: 'nope' });
  if (pathname === '/api/v2/rca-knowledge') return knowledgeList(call.url);
  if (pathname === '/api/v2/users/directory') return jsonResponse(200, listOf(MEMBERS));
  return referenceReply(pathname) ?? jsonResponse(200, listOf([]));
}

function LocationProbe() {
  const location = useLocation();
  const state = location.state as { knowledgeSearch?: string } | null;
  return <output data-testid="location" data-path={location.pathname} data-knowledge-search={state?.knowledgeSearch ?? ''} />;
}

function renderEntry() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[{ pathname: '/rca-knowledge-base/k1', state: { knowledgeSearch: '?published=unpublished' } }]}>
        <Routes>
          <Route path="/rca-knowledge-base/:entryId" element={<><KnowledgeEntryPage /><LocationProbe /></>} />
          <Route path="/rca-knowledge-base" element={<LocationProbe />} />
          <Route path="/rca/*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const region = (name: string) => screen.getByRole('region', { name });
const describedBy = (node: HTMLElement) => document.getElementById(node.getAttribute('aria-describedby') ?? '')?.textContent;
const listReads = () => calls.filter((call) => call.url.pathname === '/api/v2/rca-knowledge' && call.url.searchParams.get('limit') === '1');

beforeEach(() => {
  entry = HDPE_ENTRY;
  entryStatus = 200;
  neighbours = { newer: [], older: [] };
  calls = [];
  actAs('SuperAdmin');
  vi.stubGlobal('fetch', vi.fn(async (input: string, init: RequestInit = {}) => {
    const call = { method: init.method ?? 'GET', url: new URL(input), body: init.body ? JSON.parse(String(init.body)) : null, headers: new Headers(init.headers) };
    calls.push(call);
    return reply(call);
  }));
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
});
afterEach(() => vi.unstubAllGlobals());

describe('page 25: header, band and exits', () => {
  it('header: one h1 "Knowledge entry" after the eyebrow, no breadcrumb; the tab names the entry', async () => {
    renderEntry();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(h1.textContent).toBe('Knowledge entry');
    expect(h1.previousElementSibling?.textContent).toBe('Asset reliability');
    expect(screen.queryByRole('navigation', { name: /breadcrumb/i })).toBeNull();
    await waitFor(() => expect(document.title.startsWith(`${HDPE_TITLE} · Knowledge entry`)).toBe(true));
  });

  it('Ask B1: the entry field shows the title; without neighbours the steppers say why', async () => {
    renderEntry();
    const band = screen.getByRole('group', { name: 'Knowledge entry' });
    await waitFor(() => expect(within(band).getByRole('combobox', { name: 'Knowledge entry' }).getAttribute('placeholder')).toBe(HDPE_TITLE));
    const newer = await within(band).findByRole('button', { name: 'Newer entry' });
    const older = within(band).getByRole('button', { name: 'Older entry' });
    await waitFor(() => expect(describedBy(newer)).toBe('No newer entry in this list'));
    expect(newer.getAttribute('aria-disabled')).toBe('true');
    expect(older.getAttribute('aria-disabled')).toBe('true');
    expect(describedBy(older)).toBe('No older entry in this list');
  });

  it('Ask B1: neighbours of the same list are links that keep the list; their reads carry the list filters', async () => {
    neighbours = { newer: [entryWith('k0', { title: 'Newer lesson' })], older: [entryWith('k2', { title: 'Older lesson' })] };
    renderEntry();
    const newer = await screen.findByRole('link', { name: 'Newer entry: Newer lesson' });
    expect(newer.getAttribute('href')).toBe('/rca-knowledge-base/k0');
    expect(screen.getByRole('link', { name: 'Older entry: Older lesson' }).getAttribute('href')).toBe('/rca-knowledge-base/k2');
    const older = listReads().find((call) => call.url.searchParams.has('to'))?.url.searchParams;
    expect([older?.get('to'), older?.get('limit'), older?.get('published')]).toEqual(['2026-10-18T05:30:00Z', '1', 'false']);
    const later = listReads().find((call) => call.url.searchParams.has('from'))?.url.searchParams;
    expect([later?.get('from'), later?.get('sort'), later?.get('limit'), later?.get('published')]).toEqual(['2026-10-18T05:30:00.001Z', 'createdAt', '1', 'false']);
    fireEvent.click(newer);
    await waitFor(() => expect(screen.getByTestId('location').getAttribute('data-path')).toBe('/rca-knowledge-base/k0'));
    expect(screen.getByTestId('location').getAttribute('data-knowledge-search')).toBe('?published=unpublished');
  });

  it('exits: Source investigation opens the case with the exit glyph; Knowledge base returns to the filtered list', async () => {
    const view = renderEntry();
    const source = await screen.findByRole('link', { name: 'Source investigation' });
    expect(source.getAttribute('href')).toBe('/rca/c1');
    expect(source.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Knowledge base' }).getAttribute('href')).toBe('/rca-knowledge-base?published=unpublished');
    view.unmount();
    entry = { ...HDPE_ENTRY, rcaId: null, caseStatus: null };
    renderEntry();
    await screen.findByTestId('knowledge-detail');
    expect(screen.queryByRole('link', { name: 'Source investigation' })).toBeNull();
  });

  it('ruling 3: an entry outside the plant says so without Retry and keeps the way back; other errors offer Retry', async () => {
    entryStatus = 404;
    const view = renderEntry();
    expect(await screen.findByText('This knowledge entry is not in this plant, or not in your units.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Knowledge base' })).toBeInTheDocument();
    view.unmount();
    entryStatus = 500;
    renderEntry();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});

describe('page 25: the lesson card', () => {
  it('the lesson badge, the facts in order, then problem, root cause and recommendations; one help button', async () => {
    renderEntry();
    await screen.findByTestId('knowledge-detail');
    const lesson = region('Lesson');
    const badge = within(lesson).getByTestId('knowledge-lesson-status');
    expect([badge.textContent, badge.getAttribute('data-tone')]).toEqual(['Not verified', 'neutral']);
    for (const text of ['Gearbox functional failure', 'HDPE Extruder 1', 'Main drive and gearbox']) expect(within(lesson).getByText(text)).toBeInTheDocument();
    const status = within(lesson).getByTestId('knowledge-case-status');
    expect([status.textContent, status.getAttribute('data-tone')]).toEqual(['Closed', 'success']);
    await waitFor(() => expect(within(lesson).getByText('18 Oct 2026 by Maryam')).toBeInTheDocument());
    expect(within(lesson).getByRole('link', { name: '2 done of 2' }).getAttribute('href')).toBe('/rca/c1/actions');
    for (const heading of ['Problem', 'Root cause', 'Recommendations']) expect(within(lesson).getByRole('heading', { name: heading })).toBeInTheDocument();
    expect(screen.queryByText(/^Source investigation:/)).toBeNull();
    expect(within(lesson).getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    fireEvent.click(within(lesson).getByRole('button', { name: 'About this card: Lesson' }));
    expect(await screen.findByRole('dialog', { name: 'About the lesson' })).toBeInTheDocument();
  });

  it('a caution reads in warning, never red', async () => {
    entry = { ...HDPE_ENTRY, lessonStatus: 'caution' };
    renderEntry();
    const badge = await screen.findByTestId('knowledge-lesson-status');
    expect([badge.textContent, badge.getAttribute('data-tone')]).toEqual(['Caution: not effective', 'warning']);
  });

  it('rulings 7–8: absence is named, never dropped or zero', async () => {
    entry = { ...HDPE_ENTRY, assetId: null, assetName: null, failureMode: null, rcaId: null, caseStatus: null, problemStatement: null, description: null };
    renderEntry();
    const lesson = await screen.findByRole('region', { name: 'Lesson' });
    for (const text of ['No asset named', 'No failure mode recorded', 'No longer linked to an investigation', 'Not available without the investigation', 'Not written down.']) {
      expect(within(lesson).getByText(text)).toBeInTheDocument();
    }
    expect(within(lesson).queryByText(/0 done of 0/)).toBeNull();
  });

  it('ruling 9: "Written" follows only when the entry was first written on another plant day', async () => {
    entry = { ...HDPE_ENTRY, createdAt: '2026-10-17T05:30:00Z' };
    const view = renderEntry();
    expect(await screen.findByText('Written 17 Oct 2026')).toBeInTheDocument();
    view.unmount();
    entry = HDPE_ENTRY;
    renderEntry();
    await screen.findByTestId('knowledge-detail');
    expect(screen.queryByText(/^Written /)).toBeNull();
  });
});

describe('page 25: record quality, publication and votes', () => {
  it('ruling 10: the score plain beside the title; every factor listed at once; the help gives the rules and this sum', async () => {
    renderEntry();
    await screen.findByTestId('knowledge-detail');
    const card = region('Record quality');
    const score = within(card).getByTestId('quality-score');
    expect(score.textContent).toBe('90 / 100');
    expect(score.hasAttribute('data-tone')).toBe(false);
    const rows = within(within(card).getByTestId('quality-breakdown')).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(8);
    expect(rows.map((row) => [...row.querySelectorAll('td')].map((cell) => cell.textContent).join(' · '))).toEqual([
      'Root cause written · 30 / 30', 'Problem statement · 15 / 15', 'Recommendations · 10 / 10', 'Actions tracked · 10 / 10',
      'Verified effective · 0 / 10', 'Unit or asset named · 10 / 10', 'Linked investigation · 5 / 5', 'Helpful votes · 10 / 10',
    ]);
    expect(screen.queryByRole('button', { name: 'Quality' })).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'About this card: Record quality' }));
    const dialog = await screen.findByRole('dialog', { name: 'About record quality' });
    expect(dialog.textContent).toContain('done actions alone earn nothing');
    expect(dialog.textContent).toContain('30 + 15 + 10 + 10 + 0 + 10 + 5 + 10 = 90');
    expect(dialog.textContent).not.toMatch(/server/i);
  });

  it('ruling 11: the publication state beside its action; Unpublish says it also stops sharing', async () => {
    renderEntry();
    await screen.findByTestId('knowledge-detail');
    const card = region('Publication');
    const state = within(card).getByTestId('knowledge-publication');
    expect([state.textContent, state.getAttribute('data-tone')]).toEqual(['Published', 'info']);
    await waitFor(() => expect(within(card).getByText('18 Oct 2026 by Reza')).toBeInTheDocument());
    const unpublish = within(card).getByTestId('knowledge-publish');
    expect(unpublish.textContent).toBe('Unpublish');
    expect(describedBy(unpublish)).toBe('Unpublishing also stops sharing with other plants.');
  });

  it('ruling 11: a draft offers Publish (primary); Share stays focusable, says why and sends nothing', async () => {
    entry = { ...HDPE_ENTRY, isPublished: false, publishedAt: null, publishedBy: null, shareScope: 'tenant', sharedAt: null };
    actAs('manager_approver');
    renderEntry();
    const publish = await screen.findByTestId('knowledge-publish');
    expect(publish.textContent).toBe('Publish');
    expect(publish.className).toContain('bg-primary');
    const share = screen.getByTestId('knowledge-share');
    expect(share.getAttribute('aria-disabled')).toBe('true');
    expect(describedBy(share)).toBe('Publish the entry first: only published entries can be shared.');
    fireEvent.click(share);
    fireEvent.click(publish);
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/publish'))).toBe(true));
    expect(calls.find((call) => call.url.pathname.endsWith('/publish'))?.headers.get('If-Match')).toBe('"3"');
    expect(calls.some((call) => call.url.pathname.endsWith('/share'))).toBe(false);
  });

  it('ruling 12: who may act, for those who cannot; read-only roles see the read-only hint and no votes; operators vote', async () => {
    actAs('production_engineer');
    const first = renderEntry();
    await screen.findByTestId('knowledge-detail');
    expect(screen.queryByTestId('knowledge-publish')).toBeNull();
    expect(screen.getByText('Reliability engineers and manager approvers publish entries; manager approvers share them with other plants.')).toBeInTheDocument();
    first.unmount();
    actAs('reliability_engineer');
    const second = renderEntry();
    expect(await screen.findByTestId('knowledge-publish')).toBeInTheDocument();
    expect(screen.queryByTestId('knowledge-share')).toBeNull();
    expect(screen.getByText('Manager approvers share entries with other plants.')).toBeInTheDocument();
    second.unmount();
    actAs('viewer');
    const third = renderEntry();
    expect(await screen.findByTestId('read-only-hint')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Was this helpful?' })).toBeNull();
    third.unmount();
    actAs('operator');
    renderEntry();
    expect(await screen.findByRole('button', { name: /^Helpful/ })).toBeInTheDocument();
  });

  it('ruling 13: the chosen vote takes the selected look; a vote is sent once with its key', async () => {
    entry = { ...HDPE_ENTRY, myVote: 'helpful' };
    renderEntry();
    const helpful = await screen.findByRole('button', { name: /^Helpful/ });
    expect(helpful.getAttribute('aria-pressed')).toBe('true');
    expect(helpful.className).toContain('bg-surface-selected');
    expect(helpful.className).not.toContain('bg-primary');
    fireEvent.click(helpful);
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/votes'))).toBe(true));
    const vote = calls.find((call) => call.url.pathname.endsWith('/votes'));
    expect(vote?.body).toEqual({ helpful: true });
    expect(vote?.headers.get('Idempotency-Key')).toBeTruthy();
  });
});
