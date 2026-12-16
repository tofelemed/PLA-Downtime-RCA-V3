import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { actAs } from '@/test/acting-user';
import { HDPE_ENTRY, HDPE_TITLE, jsonResponse, listOf, MEMBERS, referenceReply } from './knowledge-test-fixtures';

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
let refuse: boolean;
let calls: Call[];

function reply(call: Call): Response {
  const { pathname } = call.url;
  if (call.method === 'POST') return refuse ? jsonResponse(412, { code: 'PRECONDITION_FAILED', message: 'changed' }) : jsonResponse(200, { ...entry, rowVersion: entry.rowVersion + 1 });
  if (pathname === '/api/v2/rca-knowledge/k1') return entryStatus === 200 ? jsonResponse(200, entry) : jsonResponse(entryStatus, { message: 'nope' });
  if (pathname === '/api/v2/rca-knowledge') return jsonResponse(200, listOf([entry]));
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

beforeEach(() => {
  entry = HDPE_ENTRY;
  entryStatus = 200;
  refuse = false;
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

const header = () => screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;

describe('page 25: header, dropdown and the way back', () => {
  it('header: "Knowledge base › <entry>", the parent the way back to the filtered list; the tab names both', async () => {
    renderEntry();
    const h1 = await screen.findByRole('heading', { level: 1, name: HDPE_TITLE });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const parent = within(header()).getByTestId('page-parent');
    expect([parent.textContent, parent.getAttribute('href')]).toEqual(['Knowledge base', '/rca-knowledge-base?published=unpublished']);
    expect(h1.closest('header')).toBe(header());
    expect(screen.queryByRole('navigation', { name: /breadcrumb/i })).toBeNull();
    await waitFor(() => expect(document.title.startsWith(`Knowledge base · ${HDPE_TITLE}`)).toBe(true));
  });

  it('the entry dropdown top right shows the title, with no ‹ › steppers; its options carry the list filters', async () => {
    renderEntry();
    const select = await within(header()).findByRole('combobox', { name: 'Knowledge entry' });
    await waitFor(() => expect(select.getAttribute('placeholder')).toBe(HDPE_TITLE));
    expect(screen.queryByRole('button', { name: /Newer entry|Older entry/ })).toBeNull();
    expect(screen.queryByTestId('entry-band')).toBeNull();
  });

  it('the label row: lesson status, published with who and when on hover, shared with the day on hover', async () => {
    renderEntry();
    const labels = await screen.findByTestId('entry-labels');
    const lesson = within(labels).getByTestId('knowledge-lesson-status');
    expect([lesson.textContent, lesson.getAttribute('data-tone')]).toEqual(['Not verified', 'neutral']);
    const published = within(labels).getByTestId('knowledge-publication');
    expect([published.textContent, published.getAttribute('data-tone')]).toEqual(['Published', 'info']);
    await waitFor(() => expect(within(labels).getByTestId('knowledge-published-on').getAttribute('title')).toBe('Published 18 Oct 2026 by Reza'));
    expect(within(labels).getByTestId('knowledge-shared').getAttribute('title')).toBe('Shared 18 Oct 2026');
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

describe('page 25: the Lesson and Investigation cards', () => {
  it('Lesson: problem, root cause, failure mode and recommendations as label + value rows; one "?" with the lesson status rule', async () => {
    renderEntry();
    await screen.findByTestId('knowledge-detail');
    const lesson = region('Lesson');
    const terms = [...within(lesson).getByTestId('knowledge-lesson').querySelectorAll('dt')].map((term) => term.textContent);
    expect(terms).toEqual(['Problem', 'Root cause', 'Failure mode', 'Recommendations']);
    expect(within(lesson).getByText('Gearbox functional failure')).toBeInTheDocument();
    expect(within(lesson).getAllByRole('listitem')).toHaveLength(2);
    expect(within(lesson).getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    fireEvent.click(within(lesson).getByRole('button', { name: 'About this card: Lesson' }));
    expect(await screen.findByRole('dialog', { name: 'About the lesson' })).toBeInTheDocument();
  });

  it('Investigation: the source investigation opens it with its status; verdict, unit, asset, closed and actions follow', async () => {
    renderEntry();
    await screen.findByTestId('knowledge-detail');
    const card = region('Investigation');
    const terms = [...within(card).getByTestId('knowledge-facts').querySelectorAll('dt')].map((term) => term.textContent);
    expect(terms).toEqual(['Investigation', 'Effectiveness', 'Unit', 'Asset', 'Closed', 'Actions']);
    expect(within(card).getByTestId('knowledge-source').getAttribute('href')).toBe('/rca/c1');
    const status = within(card).getByTestId('knowledge-case-status');
    expect([status.textContent, status.getAttribute('data-tone')]).toEqual(['Closed', 'success']);
    expect(within(card).getByText('Not verified yet')).toBeInTheDocument();
    for (const text of ['HDPE Extruder 1', 'Main drive and gearbox']) expect(within(card).getByText(text)).toBeInTheDocument();
    await waitFor(() => expect(within(card).getByText('18 Oct 2026 by Maryam')).toBeInTheDocument());
    expect(within(card).getByRole('link', { name: '2 done of 2' }).getAttribute('href')).toBe('/rca/c1/actions');
  });

  it('D14: the verdict reads in words as sent; "Not enough evidence yet" carries no figure', async () => {
    entry = { ...HDPE_ENTRY, caseEffectiveness: 'insufficient_evidence' };
    renderEntry();
    const verdict = await screen.findByTestId('knowledge-verdict');
    expect([verdict.textContent, verdict.getAttribute('data-tone')]).toEqual(['Not enough evidence yet', 'warning']);
    expect(region('Investigation').textContent).not.toMatch(/\d+(\.\d+)?\s?%/);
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
    await screen.findByTestId('knowledge-detail');
    const all = `${region('Lesson').textContent} ${region('Investigation').textContent}`;
    for (const text of ['No asset named', 'No failure mode recorded', 'No longer linked to an investigation', 'Not available without the investigation', 'Not written down']) {
      expect(all).toContain(text);
    }
    expect(all).not.toMatch(/0 done of 0/);
    expect(screen.queryByTestId('knowledge-source')).toBeNull();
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

describe('page 25: record quality, commands by role and votes', () => {
  it('ruling 10: the score plain beside the title; every factor listed at once; the "?" gives the formula and this sum', async () => {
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
    fireEvent.click(within(card).getByRole('button', { name: 'About this card: Record quality' }));
    const dialog = await screen.findByRole('dialog', { name: 'About record quality' });
    expect(dialog.textContent).toContain('done actions alone earn no “verified effective” points');
    expect(dialog.textContent).toContain('30 + 15 + 10 + 10 + 0 + 10 + 5 + 10 = 90');
    expect(dialog.textContent).not.toMatch(/server/i);
  });

  it('header: Unpublish is grey and says on hover it also stops sharing; Stop sharing is grey', async () => {
    renderEntry();
    const unpublish = await within(header()).findByTestId('knowledge-publish');
    expect(unpublish.textContent).toBe('Unpublish');
    expect(unpublish.className).toContain('bg-surface-raised');
    expect(unpublish.getAttribute('title')).toBe('Unpublishing also stops sharing with other plants.');
    const share = within(header()).getByTestId('knowledge-share');
    expect([share.textContent, (share as HTMLButtonElement).disabled]).toEqual(['Stop sharing', false]);
  });

  it('header: a draft offers Publish (primary, last); Share is disabled, says why on hover and sends nothing', async () => {
    entry = { ...HDPE_ENTRY, isPublished: false, publishedAt: null, publishedBy: null, shareScope: 'tenant', sharedAt: null };
    actAs('manager_approver');
    renderEntry();
    const publish = await within(header()).findByTestId('knowledge-publish');
    expect(publish.textContent).toBe('Publish');
    expect(publish.className).toContain('bg-primary');
    const buttons = within(header()).getAllByRole('button');
    expect(buttons[buttons.length - 1]).toBe(publish);
    const share = within(header()).getByTestId('knowledge-share') as HTMLButtonElement;
    expect(share.disabled).toBe(true);
    expect(describedBy(share)).toBe('Publish the entry first: only published entries can be shared.');
    await waitFor(() => expect(share.getAttribute('title')).toBe('Publish the entry first: only published entries can be shared.'));
    fireEvent.click(share);
    fireEvent.click(publish);
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/publish'))).toBe(true));
    expect(calls.find((call) => call.url.pathname.endsWith('/publish'))?.headers.get('If-Match')).toBe('"3"');
    expect(calls.some((call) => call.url.pathname.endsWith('/share'))).toBe(false);
  });

  it('a refused command shows once above the cards, never under the header button', async () => {
    refuse = true;
    renderEntry();
    fireEvent.click(await within(header()).findByTestId('knowledge-publish'));
    const alert = await screen.findByRole('alert');
    expect(header().contains(alert)).toBe(false);
  });

  it('roles: who may not act sees the command disabled with the reason; read-only roles see the counts but no vote buttons', async () => {
    actAs('production_engineer');
    const first = renderEntry();
    const publish = (await within(header()).findByTestId('knowledge-publish')) as HTMLButtonElement;
    expect([publish.disabled, describedBy(publish)]).toEqual([true, 'Only reliability engineers and manager approvers publish entries.']);
    expect(describedBy(within(header()).getByTestId('knowledge-share'))).toBe('Only manager approvers share entries with other plants.');
    first.unmount();
    actAs('reliability_engineer');
    const second = renderEntry();
    expect(((await within(header()).findByTestId('knowledge-publish')) as HTMLButtonElement).disabled).toBe(false);
    expect((within(header()).getByTestId('knowledge-share') as HTMLButtonElement).disabled).toBe(true);
    second.unmount();
    actAs('viewer');
    const third = renderEntry();
    await screen.findByTestId('knowledge-detail');
    expect(within(region('Was this helpful?')).getByTestId('knowledge-helpful').textContent).toBe('1');
    expect(screen.queryByRole('button', { name: /^Helpful/ })).toBeNull();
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
