import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { parseFilters } from '../model/downtime-filters';

const POLY1 = { kind: 'upstream_starvation' as const, unitId: 'u-poly1', unitCode: 'POLY1', ongoing: true };
const GROUPS: DowntimeGroupView[] = [
  { key: null, label: null, origin: POLY1, value: '7200', share: '0.8', cumulativeShare: '0.8', periods: 1 },
  { key: null, label: null, origin: null, value: '1800', share: '0.2', cumulativeShare: '1', periods: 1 },
];
const RESPONSE = {
  data: { unit: 's', groups: GROUPS, calculationRunIds: ['run-1'] }, calculationRunId: null, policyVersion: null, scope: { tenantId: 'tenant-a' },
  asOf: '2026-11-04T00:00:00.000Z', coverage: { from: '2026-11-03T00:00:00.000Z', to: '2026-11-04T00:00:00.000Z', ratio: 1 },
  dataQuality: { missingCount: 0, provisionalCount: 0 }, isProvisional: true,
};

vi.mock('@/api/v2/queries/reports', () => ({
  useDowntimeReport: () => ({ data: RESPONSE, isLoading: false, isError: false, isSuccess: true, error: null, refetch: () => undefined }),
}));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', allReasonCodes: [] }) }));
vi.mock('./charts/reason-pareto-bars', () => ({ ReasonParetoBars: () => null }));

const { ReasonPareto } = await import('./reason-pareto');
const { CountedAtOrigin } = await import('./counted-at-origin');
const FILTERS = parseFilters(new URLSearchParams('from=2026-11-03T00:00:00.000Z&to=2026-11-04T00:00:00.000Z&units=u-ext1&analysis=reasons'), Date.parse('2026-11-04T00:00:00.000Z'));

let landed = '';
function Landing() {
  const location = useLocation();
  landed = `${location.pathname}${location.search}`;
  return null;
}

describe('derived starvation on the reason card and the summary (7.7d, D-P7-9, OD9)', () => {
  it('the origin row reads "Starved by upstream (derived) — POLY1 · Ongoing", apart from "Not coded", and opens POLY1\'s stops in Event Hub', () => {
    const onEvents = vi.fn();
    render(
      <MemoryRouter initialEntries={['/downtime/causes']}>
        <Routes>
          <Route path="/downtime/causes" element={<ReasonPareto filters={FILTERS} onChange={() => undefined} onEvents={onEvents} />} />
          <Route path="/events" element={<Landing />} />
        </Routes>
      </MemoryRouter>,
    );
    const table = screen.getByRole('table', { name: 'Reasons, largest first' });
    const origin = within(table).getByRole('button', { name: 'Open the stops of POLY1 in Event Hub' });
    expect(origin).toHaveTextContent('Starved by upstream (derived) — POLY1 · Ongoing');
    expect(within(table).getByRole('button', { name: 'List the stops of Not coded' })).toBeInTheDocument();
    expect(within(origin.closest('tr') as HTMLElement).queryByTestId('start-rca')).toBeNull();
    // owner 13 Dec 2026: the note is a line of the card's one "!", not a text row
    expect(screen.queryByTestId('origin-drill-note')).toBeNull();
    expect(screen.getByTestId('reason-pareto-notices')).toHaveAccessibleName(/POLY1's stop durations can exceed the seconds charged here/);
    fireEvent.click(origin);
    expect(onEvents).not.toHaveBeenCalled();
    expect(landed).toContain('/events?');
    expect(landed).toContain('u-poly1');
    expect(landed).not.toContain('u-ext1');
  });

  it('the starvation counted at an origin unit in the scope is listed outside Total downtime; nothing shows without it', () => {
    const { container, rerender } = render(<CountedAtOrigin report={{ starvationAtOrigin: [{ originUnitId: 'u-poly1', originUnitCode: 'POLY1', seconds: '7200' }] }} />);
    expect(screen.getByTestId('counted-at-origin')).toHaveTextContent(/^Starved by upstream \(derived\) — counted at POLY1: .+, not in Total downtime$/);
    rerender(<CountedAtOrigin report={{ starvationAtOrigin: [] }} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<CountedAtOrigin report={{}} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<CountedAtOrigin report={undefined} />);
    expect(container).toBeEmptyDOMElement();
  });
});
