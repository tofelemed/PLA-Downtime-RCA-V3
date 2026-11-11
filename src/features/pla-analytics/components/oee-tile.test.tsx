import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { KpiAggregateView } from '@/api/v2/types/reports';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { OeeTile } = await import('./oee-tile');

const view = (over: Partial<KpiAggregateView>): KpiAggregateView => ({ metric: 'oee', numerator: '9', denominator: '10', value: '0.9', unit: 'ratio', quality: 'ok', reason: null, rows: 1, missing: 0, ...over });
const MISSING = view({ value: null, numerator: '0', denominator: '0', quality: 'unavailable', reason: 'no_scheduled_time' });
const DRILL = { to: '/pla-analytics/losses?breakdown=loss-events&oee=availability', label: 'Loss events' };
const tile = (props: Partial<Parameters<typeof OeeTile>[0]> = {}) =>
  render(
    <MemoryRouter>
      <OeeTile title="Availability" view={view({})} testId="tile" {...props} />
    </MemoryRouter>,
  );

describe('OeeTile (page 5, rulings 3, 5, 7 and 12)', () => {
  it('has no help button of its own', () => {
    tile({ view: MISSING });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('renders the drill as "<label> ↗"', () => {
    const { unmount } = tile({ drill: DRILL });
    expect(screen.getByRole('link', { name: 'Loss events ↗' })).toHaveAttribute('href', DRILL.to);
    unmount();
    tile();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('missing value: "—" and the reason caption', () => {
    tile({ view: MISSING, drill: DRILL });
    const element = screen.getByTestId('tile');
    expect(within(element).getByTestId('oee-tile-value').textContent).toBe('—');
    expect(within(element).getByText('Not available: no scheduled time')).toBeInTheDocument();
    expect(element.textContent?.match(/Not available/g)).toHaveLength(1);
    expect(element).toHaveAttribute('data-reason', 'no_scheduled_time');
    expect(element).toHaveAttribute('data-reason-text', 'No scheduled time');
    expect(element).toHaveAttribute('data-value', '');
  });

  it('showReason false: "Not available" without the reason', () => {
    tile({ view: MISSING, showReason: false });
    const element = screen.getByTestId('tile');
    expect(within(element).getByText('Not available')).toBeInTheDocument();
    expect(element).not.toHaveTextContent('no scheduled time');
    expect(element).toHaveAttribute('data-reason-text', 'No scheduled time');
  });

  it('above 100 %: danger status badge with glyph and word', () => {
    tile({ view: view({ value: '1.013', quality: 'exception', reason: 'above_100_percent' }) });
    const element = screen.getByTestId('tile');
    expect(within(element).getByTestId('oee-tile-value')).toHaveTextContent('101.3 %');
    const badge = within(element).getByText('Above 100 %');
    expect(badge).toHaveAttribute('data-tone', 'danger');
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(element).toHaveAttribute('data-value', '1.013');
  });

  it('provisional and ok values carry no badge', () => {
    for (const quality of ['ok', 'provisional']) {
      const { unmount } = tile({ view: view({ quality }) });
      expect(screen.getByTestId('tile').querySelector('[data-tone]')).toBeNull();
      expect(screen.getByTestId('oee-tile-value')).toHaveTextContent('90.0 %');
      unmount();
    }
  });
});
