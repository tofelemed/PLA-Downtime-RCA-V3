import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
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

const { PlanTrendBars } = await import('./plan-trend-bars');
const { SeriesChart } = await import('./series-chart');
const { LossTreemap } = await import('./loss-treemap');
const { MtbfTrendLines } = await import('./mtbf-trend-lines');
const { TreemapTile } = await import('./treemap-tile');
const { OEE_LOSS_COLOURS, OEE_SERIES_COLOURS } = await import('../model/oee-colours');
const { CLASS_COLOURS } = await import('@/features/downtime-analysis/model/class-colours');

const SERIES_TOKEN = /^var\(--traverse-chart-series-[1-6]\)$/;
const partsOf = (type: string) => seen.parts.filter((part) => part.type === type).map((part) => part.props);
const last = (type: string) => partsOf(type).at(-1) as Record<string, unknown>;
const tick = (value: string) => (last('XAxis').tickFormatter as (value: unknown) => string)(value);
const legendColour = () => {
  const formatter = last('Legend').formatter as (value: string) => ReactNode;
  render(<>{formatter('A series')}</>);
  return screen.getByText('A series').style.color;
};

beforeEach(() => {
  seen.parts = [];
});

/** UI review 39.5 and D16: series in the chart series tokens, time axes in the short plant date, lines broken over missing days. */
describe('Plan trend', () => {
  const rows = [
    { label: '17 Oct 2026', tick: '17 Oct', gap: false, actual: '300', explained: '20', unexplained: '10' },
    { label: '18 Oct 2026', tick: '18 Oct', gap: true, actual: null, explained: null, unexplained: null },
  ];

  it('fills every series from the chart tokens, with no status colour', () => {
    render(<PlanTrendBars rows={rows} uom="t" />);
    const fills = partsOf('Bar').map((bar) => bar.fill);
    expect(fills).toHaveLength(3);
    for (const fill of fills) expect(fill).toMatch(SERIES_TOKEN);
  });

  it('ticks the axis in the short plant date and writes the legend in a text token', () => {
    render(<PlanTrendBars rows={rows} uom="t" />);
    expect(last('XAxis').dataKey).toBe('label');
    expect(tick('17 Oct 2026')).toBe('17 Oct');
    expect(legendColour()).toBe('var(--traverse-text-secondary)');
  });

  it('counts only the drawn periods in its caption', () => {
    render(<PlanTrendBars rows={rows} uom="t" />);
    expect(screen.getByText(/over 1 period\./)).toBeInTheDocument();
  });
});

describe('Series chart (OEE trend, unaccounted trend)', () => {
  const rows = [
    { label: '17 Oct 2026', tick: '17 Oct', values: { oee: '0.8' } },
    { label: '18 Oct 2026', tick: '18 Oct', gap: true, values: { oee: null } },
    { label: '19 Oct 2026', tick: '19 Oct', values: { oee: '0.9' } },
  ];

  it('breaks the line over a missing day and ticks in the short plant date', () => {
    render(<SeriesChart rows={rows} series={[{ key: 'oee', label: 'OEE', colour: OEE_SERIES_COLOURS.oee }]} kind="line" ratio />);
    expect(last('Line').connectNulls).toBe(false);
    expect((last('Chart').data as Array<{ oee: number | null }>).map((point) => point.oee)).toEqual([0.8, null, 0.9]);
    expect(tick('18 Oct 2026')).toBe('18 Oct');
    expect(legendColour()).toBe('var(--traverse-text-secondary)');
  });

  it('lists only the server rows in its values table and caption', () => {
    render(<SeriesChart rows={rows} series={[{ key: 'oee', label: 'OEE' }]} kind="line" ratio valuesTable />);
    expect(screen.getByText(/over 2 periods\./)).toBeInTheDocument();
    const cells = screen.getAllByRole('cell').map((cell) => cell.textContent);
    expect(cells).toEqual(['17 Oct 2026', '80.0 %', '19 Oct 2026', '90.0 %']);
  });
});

describe('OEE colours (Dashboard and PLA trends, "Where production was lost")', () => {
  it('are chart series tokens, one per component', () => {
    const colours = [...Object.values(OEE_SERIES_COLOURS), ...Object.values(OEE_LOSS_COLOURS)];
    for (const colour of colours) expect(colour).toMatch(SERIES_TOKEN);
    expect(new Set(Object.values(OEE_SERIES_COLOURS)).size).toBe(4);
    expect(OEE_LOSS_COLOURS.availability).toBe(OEE_SERIES_COLOURS.availability);
  });
});

describe('Loss treemap and MTBF chart', () => {
  it('draws its tiles with the labelling tile', () => {
    render(
      <MemoryRouter>
        <LossTreemap groups={[{ key: 'a', label: 'Main drive', amount: '12.5', unit: 't' } as never]} unit="t" />
      </MemoryRouter>,
    );
    const content = last('Treemap').content;
    expect(isValidElement(content) && (content as ReactElement).type).toBe(TreemapTile);
  });

  it('writes the MTBF legend in a text token', () => {
    render(<MtbfTrendLines rows={[{ label: 'Oct 2026', mtbf: '3600', mttr: '600' }]} />);
    expect(legendColour()).toBe('var(--traverse-text-secondary)');
  });
});

/** Status colours are for labelled states (Traverse §4, §6): none of the chart pass's files draws one as a series. */
describe('no status colour as a series', () => {
  const files = [
    'src/features/pla-analytics/charts/plan-trend-bars.tsx',
    'src/features/pla-analytics/charts/downtime-trend-bars.tsx',
    'src/features/pla-analytics/charts/downtime-pareto-bars.tsx',
    'src/features/pla-analytics/charts/oee-loss-chart.tsx',
    'src/features/pla-analytics/charts/oee-trend-chart.tsx',
    'src/features/pla-analytics/model/oee-colours.ts',
    'src/features/pla-analytics/charts/loss-treemap.tsx',
    'src/features/pla-analytics/charts/treemap-tile.tsx',
    'src/features/pla-analytics/charts/series-chart.tsx',
    'src/features/pla-analytics/tabs/oee-trend-card.tsx',
    'src/features/downtime-analysis/components/charts/pareto-chart.tsx',
    'src/features/downtime-analysis/components/charts/trend-chart.tsx',
  ];
  const STATUS = /--(?:chart-(?:danger|warning|success)|state-[a-z-]+|traverse-status-[a-z-]+|danger|warning|success)\b/;

  it.each(files)('%s', (file) => {
    expect(readFileSync(join(process.cwd(), file), 'utf8')).not.toMatch(STATUS);
  });

  it('the schedule-class chart colours are series tokens', () => {
    for (const colour of Object.values(CLASS_COLOURS)) expect(colour.chart).toMatch(SERIES_TOKEN);
  });
});
