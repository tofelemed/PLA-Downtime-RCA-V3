import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { parseFilters, previousWindow } from '../model/downtime-filters';
import { bundleBody } from '../page13-test-fixtures';
import type { WindowResponse } from './window-column';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/pla-analytics/hooks/use-production-day-start', () => ({ useProductionDayStart: () => ({ dayStart: '06:00', loading: false }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({ tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [], unitsLoading: false, allReasonCodes: [], reasonCodes: [], unitName: (id: string) => id, reasonName: (id: string) => id }),
}));

const { WindowColumn } = await import('./window-column');

const NOW = Date.parse('2026-11-12T02:30:00.000Z');
const THIS = parseFilters(new URLSearchParams('window=30d&units=u1'), NOW);
const PREVIOUS = previousWindow(THIS);
const READY = { isLoading: false, isError: false, error: null, refetch: () => undefined };
const BUNDLE_URL = new URL('http://api/reports/downtime-bundle?views=day:duration:planned');
/** The fixture's literals are wider than the API types (they reach the page as JSON in the page tests). */
const asResponse = (body: ReturnType<typeof bundleBody>) => body as unknown as WindowResponse;
const live = (provisional = true) => asResponse(bundleBody(BUNDLE_URL, { provisional, empty: false }));
const none = () => asResponse(bundleBody(BUNDLE_URL, { provisional: false, empty: true }));

type Props = Parameters<typeof WindowColumn>[0];
const show = (props: Partial<Props> = {}) =>
  render(
    <MemoryRouter>
      <WindowColumn side="this" filters={THIS} query={READY} response={live()} {...props} />
    </MemoryRouter>,
  );
const column = (name: string) => screen.getByRole('region', { name });

beforeEach(() => actAs('SuperAdmin'));

/** Page 16 rulings 6–8, 14–16: one column of the previous-period comparison. */
describe('window column', () => {
  it('no run: message, no badge', () => {
    show({ side: 'previous', filters: PREVIOUS, response: none() });
    const previous = column('Previous window');
    expect(within(previous).getByText('No calculated period in this window.')).toBeInTheDocument();
    expect(within(previous).queryByTestId('figure-status')).toBeNull();
    expect(within(previous).queryByTestId('kpi-downtime_total')).toBeNull();
    expect(within(previous).queryByTestId('snapshot-incomplete')).toBeNull();
  });

  it('provisional: warning badge', () => {
    show();
    const status = within(column('This window')).getByTestId('figure-status');
    expect(status).toHaveTextContent(/^Provisional$/);
    expect(status).toHaveAttribute('data-tone', 'warning');
    expect(screen.queryByRole('button', { name: /^About (Provisional|Approved) figures/ })).toBeNull();
  });

  it('approvedOnly and not provisional: no badge', () => {
    show({ filters: { ...THIS, approvedOnly: true }, response: live(false) });
    expect(within(column('This window')).queryByTestId('figure-status')).toBeNull();
    expect(within(column('This window')).getByTestId('kpi-downtime_total')).toBeInTheDocument();
  });

  it('previous heading carries its production days', () => {
    show({ side: 'previous', filters: PREVIOUS });
    const heading = within(column('Previous window')).getByRole('heading', { level: 3 });
    expect(heading).toHaveTextContent(/^Previous window$/);
    expect(column('Previous window')).toHaveTextContent('13 Sep – 12 Oct 2026');
    expect(column('Previous window')).not.toHaveTextContent(/Previous last|2026-09-13/);
  });

  it('this heading carries none', () => {
    show();
    expect(within(column('This window')).getByRole('heading', { level: 3 })).toHaveTextContent(/^This window$/);
    expect(column('This window')).not.toHaveTextContent(/Oct 2026|Last 30 days/);
  });

  it('note leaves out the calendar and unclassified clauses', () => {
    show();
    const note = within(column('This window')).getByTestId('snapshot-incomplete');
    expect(note).toHaveTextContent('98 % of periods calculated (1 period missing)');
    expect(within(note).getByTestId('data-coverage-no-plan')).toHaveTextContent('40 periods in this window');
    expect(within(note).getByTestId('data-coverage')).toHaveTextContent('data covers 5 % of the window');
    expect(note).not.toHaveTextContent(/calendar basis|not classed planned or unplanned/);
  });

  it('tiles drill with the column’s filters', () => {
    show({ side: 'previous', filters: PREVIOUS, response: live(false) });
    const link = within(within(column('Previous window')).getByTestId('kpi-stop_count')).getByRole('link', { name: 'Stop records' });
    const params = new URL(link.getAttribute('href') ?? '', 'http://app').searchParams;
    expect(new URL(link.getAttribute('href') ?? '', 'http://app').pathname).toBe('/downtime/stops');
    expect(params.get('from')).toBe('2026-09-13T02:30:00.000Z');
    expect(params.get('to')).toBe('2026-10-13T02:30:00.000Z');
    expect(params.get('window')).toBe('Chosen dates');
    expect(params.get('units')).toBe('u1');
    expect(within(column('Previous window')).getAllByRole('link', { name: 'Stop records' })).toHaveLength(4);
  });
});
