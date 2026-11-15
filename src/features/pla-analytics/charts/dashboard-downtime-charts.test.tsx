import type { ReactNode } from 'react';
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Part {
  type: string;
  props: Record<string, unknown>;
}

const seen = vi.hoisted(() => ({ parts: [] as Part[] }));

// jsdom has no layout: every chart part records its props, so fills, axes and line gaps can be read
vi.mock('recharts', () => {
  const part = (type: string) => (props: Record<string, unknown> & { children?: ReactNode }) => {
    seen.parts.push({ type, props });
    return <div data-part={type}>{props.children}</div>;
  };
  return {
    ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    BarChart: part('Chart'),
    ComposedChart: part('Chart'),
    LineChart: part('Chart'),
    Bar: part('Bar'),
    Line: part('Line'),
    Cell: part('Cell'),
    XAxis: part('XAxis'),
    YAxis: part('YAxis'),
    Legend: part('Legend'),
    Tooltip: part('Tooltip'),
    Treemap: part('Treemap'),
    CartesianGrid: () => null,
    LabelList: () => null,
  };
});

const { DowntimeTrendBars } = await import('./downtime-trend-bars');
const { DowntimeParetoBars } = await import('./downtime-pareto-bars');
const { CLASS_COLOURS } = await import('@/features/downtime-analysis/model/class-colours');

const SERIES_TOKEN = /^var\(--traverse-chart-series-[1-6]\)$/;
const partsOf = (type: string) => seen.parts.filter((part) => part.type === type).map((part) => part.props);
const last = (type: string) => partsOf(type).at(-1) as Record<string, unknown>;
const tick = (value: string) => (last('XAxis').tickFormatter as (value: unknown) => string)(value);

beforeEach(() => {
  seen.parts = [];
});

/** UI review 39.5 on the Dashboard's Downtime card: series tokens, short-date ticks, the Stops line broken over empty days, unclipped Pareto ticks. */
describe('Downtime trend (Dashboard)', () => {
  const rows = [
    { label: '17 Oct 2026', tick: '17 Oct', gap: false, durations: { planned: '1800', unplanned: '5400' }, stops: '9' },
    { label: '18 Oct 2026', tick: '18 Oct', gap: true, durations: {}, stops: null },
    { label: '19 Oct 2026', tick: '19 Oct', gap: false, durations: { unplanned: '600' }, stops: '3' },
  ];

  it('breaks the Stops line over a day with no data: a null point and connectNulls off', () => {
    render(<DowntimeTrendBars rows={rows} classes={['planned', 'unplanned']} />);
    expect(last('Line').connectNulls).toBe(false);
    const data = last('Chart').data as Array<{ stops: number | null }>;
    expect(data.map((point) => point.stops)).toEqual([9, null, 3]);
  });

  it("draws the classes in the Downtime pages' series colours, never the status colours", () => {
    render(<DowntimeTrendBars rows={rows} classes={['planned', 'unplanned', 'external', 'unknown']} />);
    const fills = partsOf('Bar').map((bar) => bar.fill);
    expect(fills).toEqual([CLASS_COLOURS.planned.chart, CLASS_COLOURS.unplanned.chart, CLASS_COLOURS.external.chart, CLASS_COLOURS.unknown.chart]);
    for (const fill of fills) expect(fill).toMatch(SERIES_TOKEN);
    expect(tick('19 Oct 2026')).toBe('19 Oct');
  });
});

describe('Top unplanned causes (Dashboard Pareto)', () => {
  const rows = [
    { name: 'GEARBOX Gearbox failure', tick: 'GEARBOX', value: '7200', cumulativeShare: '0.6' },
    { name: 'SPEED-LOSS Reduced extrusion rate', tick: 'SPEED-LOSS', value: '3600', cumulativeShare: '1' },
  ];

  it('ticks each bar with its code (the tooltip and the line under the chart keep the full name)', () => {
    render(<DowntimeParetoBars rows={rows} />);
    expect(last('XAxis').dataKey).toBe('name');
    expect(tick('GEARBOX Gearbox failure')).toBe('GEARBOX');
  });

  it('gives the slanted axis the room its first and longest tick need', () => {
    render(<DowntimeParetoBars rows={[{ ...rows[0], tick: 'ABCDEFGHIJKLMNOPQ…' }]} />);
    const margin = last('Chart').margin as { left: number };
    expect(margin.left).toBeGreaterThan(8);
    expect(last('XAxis').height as number).toBeGreaterThan(64);
  });

  it('draws the bars in chart series 1', () => {
    render(<DowntimeParetoBars rows={rows} />);
    expect(last('Bar').fill).toBe('var(--traverse-chart-series-1)');
  });
});
