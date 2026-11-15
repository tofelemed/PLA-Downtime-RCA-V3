import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { SignalView } from '@/api/v2/types/integration-mappings';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { trendSegments, type SignalSample } from './historian-model';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
let wide = true;
vi.mock('@/features/ux-kit/use-media-query', () => ({ useMediaQuery: (query: string, fallback: boolean) => (query === '(min-width: 640px)' ? wide : fallback) }));
vi.mock('./trend-chart', () => ({ TrendChart: ({ series }: { series: Array<{ name: string; segments: unknown[] }> }) => <div data-testid="trend-chart">{series.map((entry) => `${entry.name}:${entry.segments.length}`).join(',')}</div> }));

const { HistorianPage } = await import('./historian-page');

const signal = (id: string, name: string, patch: Partial<SignalView> = {}) => ({ id, name, semanticType: 'rate', canonicalUom: 't/h', rateTimebase: 'h', unitId: 'u1', version: 1, effectiveFrom: '2026-01-01T00:00:00Z', effectiveTo: null, maxGapSeconds: 600, ...patch }) as unknown as SignalView;
const CATALOG = [signal('s1', 'EXT1 throughput'), signal('s2', 'EXT1 pressure'), signal('s3', 'EXT1 state', { semanticType: 'state', canonicalUom: null })];
const SIX = [...CATALOG, signal('s4', 'S4'), signal('s5', 'S5'), signal('s6', 'S6')];

const at = (minute: number) => new Date(Date.UTC(2026, 10, 13, 6, 35 + minute, 12)).toISOString();
const sample = (minute: number, value: string, quality = 'good'): SignalSample => ({ observedAt: at(minute), value, stateName: null, quality, revisions: 1, sourceRevision: 1, inWindow: true }) as unknown as SignalSample;
const SAMPLES = [sample(0, '10.5'), sample(1, '11'), sample(2, '12', 'bad'), sample(87, '13'), sample(88, '14')];

const state = (minute: number, stateName: string): SignalSample => ({ ...sample(minute, ''), value: null, stateName }) as SignalSample;
/** EXT1-State on HDPE-TRAIN (UI review 59.4): RUN and STOP, no number to draw */
const STATES = [state(0, 'RUN'), state(1, 'RUN'), state(2, 'STOP'), state(3, 'RUN')];

let catalog: SignalView[] = CATALOG;
let failing = '';
/** per signal, the samples the preview answers (default: SAMPLES) */
let samplesOf: Record<string, SignalSample[]> = {};

function reply(call: V2Call) {
  if (call.url.pathname.endsWith('/signals') && call.method === 'GET') return jsonResponse(200, listPage(catalog));
  const preview = /\/signals\/([^/]+)\/preview$/.exec(call.url.pathname);
  if (preview) return preview[1] === failing ? jsonResponse(500, errorBody('INTERNAL', 'failed')) : jsonResponse(200, { engine: 'rate', samples: samplesOf[preview[1]] ?? SAMPLES, result: {} });
  return undefined;
}

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.search}</output>;
}

const show = (search = '') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/enhanced-historian${search}`]}>
        <HistorianPage />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const RANGE = `from=${encodeURIComponent('2026-11-13T06:30:00.000Z')}&to=${encodeURIComponent('2026-11-14T06:30:00.000Z')}`;

describe('page 59 — Enhanced historian', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    wide = true;
    catalog = CATALOG;
    failing = '';
    samplesOf = {};
    calls = stubV2Fetch(reply);
    actAs('SuperAdmin');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the eyebrow and the title, no button in the header', () => {
    show();
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Integration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Enhanced historian' })).toBeInTheDocument();
    expect(within(header).queryByRole('button')).toBeNull();
  });

  it('band (UI review 59.1): From and To show the dates and times the request uses, the same period as the folded summary', () => {
    const first = show(`?${RANGE}`);
    const band = screen.getByRole('group', { name: 'Trend scope' });
    expect([within(band).getByLabelText('From date'), within(band).getByLabelText('From time')].map((field) => (field as HTMLInputElement).value)).toEqual(['2026-11-13', '10:00']);
    expect([within(band).getByLabelText('To date'), within(band).getByLabelText('To time')].map((field) => (field as HTMLInputElement).value)).toEqual(['2026-11-14', '10:00']);
    first.unmount();
    // the default last 24 hours: both fields show its start time, and the folded summary reads the same time
    const second = show();
    const defaultBand = screen.getByRole('group', { name: 'Trend scope' });
    const fromTime = (within(defaultBand).getByLabelText('From time') as HTMLInputElement).value;
    expect(fromTime).toMatch(/^\d{2}:\d{2}$/);
    expect((within(defaultBand).getByLabelText('To time') as HTMLInputElement).value).toBe(fromTime);
    second.unmount();
    wide = false;
    show();
    const summary = within(screen.getByRole('group', { name: 'Trend scope' })).getByTestId('band-summary').textContent ?? '';
    const [, from, to] = /(\d{1,2}\s\w{3}\s\d{2}:\d{2}) – (\d{1,2}\s\w{3}\s\d{2}:\d{2})/.exec(summary) ?? [];
    expect([from.slice(-5), to.slice(-5)]).toEqual([fromTime, fromTime]);
  });

  it('band: the signals field reads "Choose signals", From and To have accessible names, no visible Signal label or Add button', () => {
    show();
    const band = screen.getByRole('group', { name: 'Trend scope' });
    expect(within(band).getByRole('combobox', { name: 'Signals' })).toHaveAttribute('placeholder', 'Choose signals');
    expect(within(band).getByLabelText('From date')).toBeInTheDocument();
    expect(within(band).getByLabelText('To time')).toBeInTheDocument();
    expect(within(band).getByText('From').closest('legend')).toHaveClass('sr-only');
    expect(within(band).queryByText('Signal', { selector: 'label' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Add to trend/ })).toBeNull();
  });

  it('choose up to five: two ticks write two signal keys; at five the others are disabled with the reason', async () => {
    const first = show();
    await userEvent.click(screen.getByRole('button', { name: 'Show all signals' }));
    await userEvent.click(await screen.findByRole('option', { name: /EXT1 throughput/ }));
    await userEvent.click(screen.getByRole('option', { name: /EXT1 pressure/ }));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(new URLSearchParams(screen.getByTestId('where').textContent ?? '').getAll('signal')).toEqual(['s1', 's2']));
    expect(screen.getByRole('combobox', { name: 'Signals' })).toHaveAttribute('placeholder', '2 signals');
    first.unmount();
    catalog = SIX;
    show(`?${['s1', 's2', 's3', 's4', 's5'].map((id) => `signal=${id}`).join('&')}`);
    await userEvent.click(screen.getByRole('button', { name: 'Show all signals' }));
    expect(await screen.findByText('At most 5 signals per trend.')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /S6/ })).toHaveAttribute('aria-disabled', 'true');
  });

  it('export: disabled with its reason until a series loads; then the unchanged CSV', async () => {
    const first = show();
    const disabled = screen.getByTestId('trend-export');
    expect(disabled).toBeDisabled();
    expect(document.getElementById(disabled.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Choose a signal first.');
    first.unmount();
    const created = vi.fn((_blob: Blob) => 'blob:x');
    const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    Object.assign(URL, { createObjectURL: created, revokeObjectURL: vi.fn() });
    try {
      show(`?signal=s1&${RANGE}`);
      await waitFor(() => expect(screen.getByTestId('trend-export')).toBeEnabled());
      fireEvent.click(screen.getByTestId('trend-export'));
      const text = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.readAsText(created.mock.calls[0][0]);
      });
      expect(text).toMatch(/^signal,observed_at_utc,value,state,quality,revisions\n/);
    } finally {
      Object.assign(URL, { createObjectURL: original.create, revokeObjectURL: original.revoke });
    }
  });

  it('31 days: a 40-day period marks both fields and says so, and asks for nothing', () => {
    show(`?signal=s1&from=${encodeURIComponent('2026-10-01T00:00:00.000Z')}&to=${encodeURIComponent('2026-11-10T00:00:00.000Z')}`);
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a period of at most 31 days.');
    const fields = within(screen.getByRole('group', { name: 'Trend scope' })).getByLabelText('From date').closest('div[class*="border-danger"]');
    expect(fields).not.toBeNull();
    expect(calls.some((call) => call.url.pathname.endsWith('/preview'))).toBe(false);
  });

  it('one help per card: Trend, then Samples once loaded; the trend help names thinning, state signals and gaps', async () => {
    show(`?signal=s1&${RANGE}`);
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Trend' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('thinned for drawing only');
    expect(dialog).toHaveTextContent('State signals are not drawn');
    expect(dialog).toHaveTextContent('never drawn as zero');
    expect(dialog).toHaveTextContent('the first tick of a new day reads its date');
    expect(dialog).toHaveTextContent('the line breaks');
    expect(dialog.textContent).not.toMatch(/server/i);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(await screen.findByRole('button', { name: 'About this card: Samples' })).toBeInTheDocument();
  });

  it('samples: "Samples of" in the card head; times with seconds in the short plant form; the unit in the Value heading', async () => {
    show(`?signal=s1&signal=s2&${RANGE}`);
    const card = await screen.findByRole('region', { name: 'Samples' });
    expect(within(within(card).getByTestId('section-head')).getByRole('combobox', { name: 'Samples of' })).toBeInTheDocument();
    const table = within(card).getByRole('table');
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('13 Nov 10:05:12');
    expect(within(table).getByRole('columnheader', { name: 'Value (t/h)' })).toBeInTheDocument();
  });

  it('gaps: the line breaks at an 85-minute gap with a 600 s bridge, not at a 5-minute one; thinning never joins pieces', () => {
    const split = trendSegments(SAMPLES, 600);
    expect(split.segments.map((piece) => piece.length)).toEqual([3, 2]);
    expect(split.gaps).toHaveLength(1);
    expect(trendSegments([sample(0, '1'), sample(5, '2')], 600).segments).toHaveLength(1);
    const many = Array.from({ length: 30 }, (_, i) => sample(i < 15 ? i : i + 100, String(i)));
    const thinned = trendSegments(many, 600, 10);
    expect(thinned.segments).toHaveLength(2);
    for (const piece of thinned.segments) expect(piece[piece.length - 1].t - piece[0].t).toBeLessThan(20 * 60_000);
  });

  it('error: a failed series shows its error with Retry; the other series stays drawn; no empty text', async () => {
    failing = 's2';
    show(`?signal=s1&signal=s2&${RANGE}`);
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.getByTestId('trend-chart')).toHaveTextContent('EXT1 throughput:2');
    expect(screen.queryByText('Choose one or more signals to trend.')).toBeNull();
  });

  it('phone: the band is one summary button and the samples table has one column', async () => {
    wide = false;
    show(`?signal=s1&signal=s2&${RANGE}`);
    expect(within(screen.getByRole('group', { name: 'Trend scope' })).getByRole('button', { name: /2 signals · 13\u00a0Nov\u00a010:00 – 14\u00a0Nov\u00a010:00/ })).toBeInTheDocument();
    const card = await screen.findByRole('region', { name: 'Samples' });
    expect(within(within(card).getByRole('table')).getAllByRole('columnheader')).toHaveLength(1);
  });

  it('59.4: a state signal alone draws no empty frame; the card says why and names its states', async () => {
    samplesOf = { s3: STATES };
    show(`?signal=s3&${RANGE}`);
    const notes = await screen.findByTestId('trend-unplotted');
    expect(notes).toHaveTextContent('EXT1 state holds states (RUN, STOP), which the trend does not plot; its samples are listed below.');
    expect(screen.queryByTestId('trend-chart')).toBeNull();
    expect(await screen.findByRole('region', { name: 'Samples' })).toBeInTheDocument();
  });

  it('59.4: mixed signals draw the numeric ones; the note names the state and text ones', async () => {
    samplesOf = { s3: STATES, s2: [sample(0, 'ON'), sample(1, 'OFF')] };
    show(`?signal=s1&signal=s2&signal=s3&${RANGE}`);
    expect(await screen.findByTestId('trend-chart')).toHaveTextContent(/^EXT1 throughput:2$/);
    const lines = within(screen.getByTestId('trend-unplotted')).getAllByRole('listitem').map((item) => item.textContent);
    expect(lines).toEqual([
      'EXT1 pressure holds text values, which the trend does not plot; its samples are listed below.',
      'EXT1 state holds states (RUN, STOP), which the trend does not plot; its samples are listed below.',
    ]);
  });

  it('59.5: a signal with no samples in the period is named under the chart, never drawn as zero', async () => {
    samplesOf = { s2: [{ ...sample(0, '5'), inWindow: false }] };
    show(`?signal=s1&signal=s2&${RANGE}`);
    expect(await screen.findByTestId('trend-chart')).toHaveTextContent(/^EXT1 throughput:2$/);
    expect(screen.getByTestId('trend-unplotted')).toHaveTextContent(/^EXT1 pressure: no samples in this period\.$/);
  });

  it('empty texts: no catalog names who defines signals', async () => {
    catalog = [];
    show();
    expect(await screen.findByText('No signals are defined yet. A SuperAdmin defines them on a connection under Connectivity.')).toBeInTheDocument();
  });
});
