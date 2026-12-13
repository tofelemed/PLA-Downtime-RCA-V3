import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { actAs } from '@/test/acting-user';
import { plantClockReply } from '@/test/plant-clock-view';
import type { WorkflowActions } from './hooks/use-workflow-actions';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { PeriodGrid } = await import('./components/period-grid');
const { PeriodGridFilters } = await import('./components/period-grid-filters');
const { usePeriodGridParams } = await import('./hooks/use-period-grid-params');
const { PeriodActions } = await import('./workflow/period-actions');

const PLAN = { from: '2026-10-01T00:00:00.000Z', to: '2026-11-01T00:00:00.000Z' };
const VIEW = {
  periodId: 'p2', unitId: 'u1', utcStart: '2026-10-08T06:00:00.000Z', utcEnd: '2026-10-08T14:00:00.000Z', baseRunId: 'run-1', contentHash: 'h', lines: [],
  publishedRevision: null, revision: { id: 'rev', revision: 3, lifecycle: 'draft', isStale: false, submittedBy: null, submittedHash: null },
} as unknown as ReconciliationView;

/** The band's grid filters beside the grid, as the page renders them (page 9 ruling 8: the filters moved into the band). */
function GridWithFilters({ unitId, from, to, timezone }: { unitId: string; from: string; to: string; timezone: string }) {
  const { params, onParam, bounds } = usePeriodGridParams({ from, to }, timezone);
  return (
    <>
      <PeriodGridFilters params={params} onParam={onParam} view={params.view} onView={(next) => onParam('view', next === 'approved' ? 'approved' : '')} bounds={bounds} />
      <PeriodGrid unitId={unitId} from={from} to={to} timezone={timezone} onOpen={() => undefined} />
    </>
  );
}

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

describe('period navigation, header workflow and month-lock wording (UX audit D-5, D-7, D-10)', () => {
  let urls: URL[];
  let client: QueryClient;
  let listReply: (url: URL) => unknown;
  const wrap = (node: ReactNode, path = '/plans/plan1') =>
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Routes><Route path="*" element={<>{node}<Location /></>} /></Routes></MemoryRouter></QueryClientProvider>);

  beforeEach(() => {
    urls = [];
    listReply = () => ({ items: [], nextCursor: null });
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const parsed = new URL(url);
      const clock = plantClockReply(parsed); // the server's production days of Go to date (HDPE, 06:00 Tehran)
      if (clock) return new Response(JSON.stringify(clock), { status: 200, headers: { 'Content-Type': 'application/json' } });
      if (!parsed.pathname.endsWith('/loss-accounting')) urls.push(parsed);
      return new Response(JSON.stringify(listReply(parsed)), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    actAs('Manager', 'user-me');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('Go to date starts the server window at that plant date and keeps the date and state in the URL', async () => {
    wrap(<GridWithFilters unitId="u1" from={PLAN.from} to={PLAN.to} timezone="UTC" />, '/plans/plan1?state=draft');
    await waitFor(() => expect(urls).toHaveLength(1));
    expect(urls[0].searchParams.get('from')).toBe(PLAN.from);
    expect(urls[0].searchParams.getAll('workflowState')).toEqual(['draft']);
    // the band's plant-date field (UI review 9.5, X1): typed in the plant format, applied when the field is left
    const field = screen.getByRole('textbox', { name: 'Go to date' });
    fireEvent.change(field, { target: { value: '2026-10-12' } });
    fireEvent.blur(field);
    await waitFor(() => expect(urls.some((u) => u.searchParams.get('from') === '2026-10-12T02:30:00.000Z')).toBe(true));
    expect(screen.getByTestId('location')).toHaveTextContent('/plans/plan1?state=draft&date=2026-10-12');
    fireEvent.click(screen.getByTestId('grid-date-clear'));
    expect(screen.getByTestId('location')).toHaveTextContent('/plans/plan1?state=draft');
  });

  describe('header workflow actions (owner P02 D3: the sticky strip, the Approval card and the steppers are gone)', () => {
    const actions = (patch: Partial<WorkflowActions> = {}) => ({ pending: null, problem: null, recomputeState: null, submit: vi.fn(async () => true), ...patch }) as unknown as WorkflowActions;
    const header = (view: ReconciliationView, patch: Partial<WorkflowActions> = {}, unsavedLines = false) =>
      <PeriodActions view={view} actions={actions(patch)} shown="current" onShowCurrent={() => undefined} unsavedLines={unsavedLines} timezone="UTC" />;

    it('a writer submits from the header, with Recompute and More beside it', () => {
      const shared = actions();
      wrap(<PeriodActions view={VIEW} actions={shared} shown="current" onShowCurrent={() => undefined} unsavedLines={false} timezone="UTC" />);
      expect(screen.getByTestId('wf-recompute')).toBeInTheDocument();
      expect(screen.getByTestId('period-more')).toBeInTheDocument();
      fireEvent.click(screen.getByTestId('wf-submit'));
      expect(shared.submit).toHaveBeenCalledTimes(1);
    });

    it('disables Submit with the blocking reasons on hover', () => {
      wrap(header({ ...VIEW, baseRunId: null }, {}, true));
      const submit = screen.getByTestId('wf-submit');
      expect(submit).toBeDisabled();
      expect(screen.getByTestId('disabled-reason')).toHaveTextContent('Not calculated yet: recompute first. Unsaved loss-line changes');
    });

    it('a viewer gets no workflow action', () => {
      actAs('viewer');
      wrap(header(VIEW));
      expect(screen.queryByTestId('wf-submit')).toBeNull();
      expect(screen.queryByTestId('wf-recompute')).toBeNull();
    });

    it('an approved period offers "Reopen…", not "Unlock" (D-7)', () => {
      const approved = { ...VIEW, revision: { ...VIEW.revision, lifecycle: 'approved' } } as ReconciliationView;
      wrap(header(approved));
      expect(screen.getByTestId('wf-revise')).toHaveTextContent('Reopen…');
      expect(screen.queryByText(/Unlock/)).toBeNull();
    });
  });
});
