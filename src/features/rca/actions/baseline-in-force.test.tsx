import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { RcaActionView, RcaCaseView, RcaOutcomeView, RcaPostAction } from '@/api/v2/types/rca';
import type { RcaActionBaseline, RcaBaselineCorrection, RcaBaselineUsed } from '@/api/v2/types/rca-workflow';
import { CaseWorkspaceContext } from '../case/case-context';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const { ActionBaseline } = await import('./action-baseline');
const { OutcomeRealized } = await import('../components/outcome-realized');

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const list = (items: unknown[]) => ({ items, nextCursor: null, asOf: '2026-11-14T00:00:00Z', scope: { tenantId: 'tenant-a' } });

const CASE = { id: 'c1', title: 'Feed pump trips', status: 'Monitoring', rowVersion: 3 } as unknown as RcaCaseView;

const correction = (value: string, status: RcaBaselineCorrection['status']): RcaBaselineCorrection => ({
  value,
  reason: status === 'approved' ? 'one stop was recorded twice' : 'a third stop was a planned test',
  status,
  proposedBy: 'farid',
  proposedAt: '2026-11-10T08:00:00Z',
  decidedBy: status === 'pending' ? null : 'reza',
  decidedAt: status === 'pending' ? null : '2026-11-10T09:00:00Z',
  note: null,
});

const CORRECTED: RcaBaselineUsed = { source: 'corrected', value: '4', correctionApprovedAt: '2026-11-10T09:00:00Z' };
const POST = {
  realized: { metric: 'recurrences', expected: '2', observed: '1', difference: '1', basis: 'run_hours', baselineUsed: CORRECTED },
  effectiveness: { verdict: 'effective', baselineRate: '6.67', postRate: '3.33', reduction: '0.5', mtbfLowerBound95Hours: null, reasons: [], baselineUsed: CORRECTED },
} as unknown as RcaPostAction;

const baseline = (patch: Partial<RcaActionBaseline>): RcaActionBaseline =>
  ({ metric: 'recurrences', windowDays: 90, value: '6', declared: false, ...patch }) as RcaActionBaseline;
const action = (patch: Partial<RcaActionView>): RcaActionView => ({ id: 'a1', baselinePolicyVersion: 1, postAction: null, ...patch }) as RcaActionView;

describe('an approved baseline correction stays in force until replaced (owner, 14 Nov 2026)', () => {
  let client: QueryClient;
  const wrap = (node: ReactNode) =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <CaseWorkspaceContext.Provider value={{ rca: CASE, readOnly: false, canWrite: true, closed: false, basePath: '/rca/c1' }}>{node}</CaseWorkspaceContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.stubGlobal('fetch', vi.fn(async () => json(list([]))));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('a waiting proposal is listed under the approved correction in force, and the results name the baseline they used', () => {
    const four = correction('4', 'approved');
    wrap(<ActionBaseline action={action({ baseline: baseline({ approvedCorrection: four, correction: correction('3', 'pending') }), postAction: POST })} />);
    expect(screen.getByTestId('baseline-correction-in-force')).toHaveTextContent('Correction to 4 (approved, in force): one stop was recorded twice');
    expect(screen.getByTestId('baseline-correction')).toHaveTextContent('Correction to 3 (waiting for a decision): a third stop was a planned test');
    expect(screen.getByTestId('results-baseline')).toHaveTextContent(
      'The verdict and the realized difference were worked out from the approved baseline correction.',
    );
  });

  it('after a rejection the approved correction stays listed as in force', () => {
    const four = correction('4', 'approved');
    wrap(<ActionBaseline action={action({ baseline: baseline({ approvedCorrection: four, correction: correction('3', 'rejected') }), postAction: POST })} />);
    expect(screen.getByTestId('baseline-correction-in-force')).toHaveTextContent('Correction to 4 (approved, in force)');
    expect(screen.getByTestId('baseline-correction')).toHaveTextContent('Correction to 3 (rejected)');
  });

  it('an approved latest correction is listed once, as in force', () => {
    const four = correction('4', 'approved');
    wrap(<ActionBaseline action={action({ baseline: baseline({ approvedCorrection: four, correction: four }) })} />);
    expect(screen.queryByTestId('baseline-correction-in-force')).toBeNull();
    expect(screen.getByTestId('baseline-correction')).toHaveTextContent('Correction to 4 (approved, in force)');
    expect(screen.queryByTestId('results-baseline')).toBeNull();
  });

  it('without any correction no line names the baseline', () => {
    wrap(<ActionBaseline action={action({ baseline: baseline({ correction: null }), postAction: POST })} />);
    expect(screen.queryByTestId('results-baseline')).toBeNull();
  });

  it('the Outcome card says when expected came from the approved correction', () => {
    const outcome = {
      rcaId: 'c1',
      note: '',
      realized: [
        { actionId: 'a1', title: 'Realign coupling', metric: 'recurrences', expected: '2', observed: '1', difference: '1', verdict: 'effective', baselineUsed: CORRECTED },
        { actionId: 'a2', title: 'Replace seal', metric: 'recurrences', expected: '3', observed: '1', difference: '2', verdict: 'effective', baselineUsed: { source: 'counted', value: '6', correctionApprovedAt: null } },
      ],
    } as unknown as RcaOutcomeView;
    wrap(<OutcomeRealized data={outcome} />);
    const lines = screen.getAllByTestId('realized-baseline');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toHaveTextContent('Expected from the approved baseline correction.');
    expect(lines[0].closest('li')).toHaveTextContent('Realign coupling');
  });
});
