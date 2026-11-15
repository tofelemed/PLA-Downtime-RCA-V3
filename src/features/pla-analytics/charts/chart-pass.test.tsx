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
const { OEE_SERIES_COLOURS, oeeSeriesColour } = await import('../model/oee-colours');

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

/** UI review 39.5 and D16: time axes in the short plant date, lines broken over missing days; the established chart colours (owner D34). */
describe('Plan trend', () => {
  const rows = [
    { label: '17 Oct 2026', tick: '17 Oct', gap: false, actual: '300', explained: '20', unexplained: '10' },
    { label: '18 Oct 2026', tick: '18 Oct', gap: true, actual: null, explained: null, unexplained: null },
  ];

  it('keeps its established colours: actual slate, explained orange, not explained the loss red (owner D34)', () => {
    render(<PlanTrendBars rows={rows} uom="t" />);
    expect(partsOf('Bar').map((bar) => bar.fill)).toEqual(['hsl(var(--chart-8))', 'hsl(var(--chart-2))', 'hsl(var(--chart-danger))']);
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

describe('OEE colours (Dashboard OEE trend and PLA OEE over time)', () => {
  it('are the dashboard colours as before (owner D34): Availability the neutral slate, never the alarm red', () => {
    expect(OEE_SERIES_COLOURS).toEqual({ oee: 'hsl(var(--chart-1))', availability: 'hsl(var(--chart-8))', performance: 'hsl(var(--chart-2))', quality: 'hsl(var(--chart-warning))' });
    expect(oeeSeriesColour('reconciled_quality')).toBe('hsl(var(--chart-warning))');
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
