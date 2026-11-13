import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import { tilesOf } from '../model/kpi-display';
import { FigureRow } from './figure-row';

const view = (metric: string, value: string | null, reason: string | null = null, quality = value === null ? 'unavailable' : 'ok'): KpiAggregateView =>
  ({ metric, numerator: value, denominator: null, value, unit: 's', quality, reason, rows: 1, missing: 0 }) as KpiAggregateView;

const TILES = tilesOf(['downtime_total', 'mean_stop_duration', 'scheduled_availability']);
const drill = (metric: string) => (metric === 'downtime_total' ? { to: '/downtime/stops', label: 'Stop records' } : null);

/** Page 13 rulings 14 and 16: a "—" says why on screen; a figure with a list opens it. */
describe('FigureRow', () => {
  it('reasons that differ stay under their own tiles; no row line', () => {
    render(
      <MemoryRouter>
        <FigureRow tiles={TILES} views={[view('downtime_total', '3600'), view('mean_stop_duration', null, 'no_completed_stops'), view('scheduled_availability', null, 'no_known_time')]} drillOf={drill} testId="row" />
      </MemoryRouter>,
    );
    expect(within(screen.getByTestId('kpi-mean_stop_duration')).getByTestId('kpi-reason')).toHaveTextContent('No completed stops in the window');
    expect(within(screen.getByTestId('kpi-scheduled_availability')).getByTestId('kpi-reason')).toHaveTextContent('No state data covers this window');
    expect(screen.queryByText(/^Not available:/)).toBeNull();
    expect(within(screen.getByTestId('kpi-downtime_total')).getByRole('link', { name: 'Stop records' })).toHaveAttribute('href', '/downtime/stops');
  });

  it('a shared reason is said once under the row; a "—" tile has no drill', () => {
    render(
      <MemoryRouter>
        <FigureRow tiles={TILES} views={[view('downtime_total', null, 'not_by_schedule_class'), view('mean_stop_duration', null, 'not_by_schedule_class'), view('scheduled_availability', null, 'not_by_schedule_class')]} drillOf={drill} testId="row" />
      </MemoryRouter>,
    );
    expect(screen.getAllByText('Not available: not split by schedule class.')).toHaveLength(1);
    expect(screen.queryAllByTestId('kpi-reason')).toHaveLength(0);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('an exception reads "Above 100 %" as a danger badge; a provisional figure stays quiet', () => {
    render(
      <MemoryRouter>
        <FigureRow tiles={TILES} views={[view('downtime_total', '3600', null, 'provisional'), view('mean_stop_duration', '60'), view('scheduled_availability', '1.02', 'above_100_percent', 'exception')]} drillOf={drill} />
      </MemoryRouter>,
    );
    const badge = within(screen.getByTestId('kpi-scheduled_availability')).getByText('Above 100 %');
    expect(badge.closest('[data-tone]')).toHaveAttribute('data-tone', 'danger');
    expect(screen.getByTestId('kpi-downtime_total')).not.toHaveTextContent(/Provisional/);
    expect(within(screen.getByTestId('kpi-downtime_total')).queryByTestId('kpi-caption')).toBeNull();
  });
});
