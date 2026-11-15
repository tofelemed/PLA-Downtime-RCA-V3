import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DowntimeGroupView } from '@/api/v2/types/reports';

interface Part {
  type: string;
  props: Record<string, unknown>;
}

const seen = vi.hoisted(() => ({ parts: [] as Part[] }));

// jsdom has no layout: every chart part records its props, so fills, axes and margins can be read
vi.mock('recharts', () => {
  const part = (type: string) => (props: Record<string, unknown> & { children?: ReactNode }) => {
    seen.parts.push({ type, props });
    return <div data-part={type}>{props.children}</div>;
  };
  return {
    ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    BarChart: part('Chart'),
    ComposedChart: part('Chart'),
    Bar: part('Bar'),
    Line: part('Line'),
    XAxis: part('XAxis'),
    YAxis: part('YAxis'),
    Legend: part('Legend'),
    Tooltip: part('Tooltip'),
    CartesianGrid: () => null,
    LabelList: () => null,
  };
});

const { ParetoChart } = await import('./pareto-chart');
const { TrendChart } = await import('./trend-chart');
const { CLASS_COLOURS } = await import('../../model/class-colours');

const partsOf = (type: string) => seen.parts.filter((part) => part.type === type).map((part) => part.props);
const last = (type: string) => partsOf(type).at(-1) as Record<string, unknown>;

const group = (key: string, label: string): DowntimeGroupView => ({ key, label, value: '3600', share: null, cumulativeShare: '0.5', periods: 1 });

beforeEach(() => {
  seen.parts = [];
  vi.stubGlobal('matchMedia', () => ({ matches: true, media: '', addEventListener: () => undefined, removeEventListener: () => undefined }));
});

afterEach(() => vi.unstubAllGlobals());

/** UI review 39.5 on the Downtime pages (13, 15, 16): unclipped slanted ticks, a time-scale trend axis; colours as before (owner D34). */
describe('Downtime Pareto (page 15)', () => {
  it('draws the bars in the loss red, as before (owner D34)', () => {
    render(<ParetoChart groups={[group('g', 'GEARBOX · Gearbox failure')]} unit="s" labelOf={(g) => g.label ?? 'Not coded'} onBar={() => undefined} />);
    expect(last('Bar').fill).toBe('hsl(var(--chart-danger))');
  });

  it('gives a long first code the left room and the axis height it needs', () => {
    const long = group('q', 'QUALITY-DOWNGRADE-LONG-CODE · Downgrade');
    render(<ParetoChart groups={[long]} unit="count" labelOf={(g) => g.label ?? 'Not coded'} onBar={() => undefined} />);
    expect((last('Chart').margin as { left: number }).left).toBeGreaterThan(8);
    expect(last('XAxis').height as number).toBeGreaterThan(72);
  });
});

describe('Downtime trend (pages 13 and 16)', () => {
  const rows = [
    { key: '2026-10-17', label: '17 Oct 2026', tick: '17 Oct', values: { planned: '600', unplanned: '5400' } },
    { key: '2026-10-18', label: '18 Oct 2026', tick: '18 Oct', gap: true, values: {} },
  ];

  it('fills each class with its established colour from the shared class map (owner D34)', () => {
    render(<TrendChart rows={rows} classes={['planned', 'unplanned', 'external', 'unknown']} unit="s" />);
    const fills = partsOf('Bar').map((bar) => bar.fill);
    expect(fills).toEqual([CLASS_COLOURS.planned.chart, CLASS_COLOURS.unplanned.chart, CLASS_COLOURS.external.chart, CLASS_COLOURS.unknown.chart]);
    expect(CLASS_COLOURS.unplanned.chart).toBe('hsl(var(--chart-danger))');
  });

  it('ticks the short date and counts only the drawn periods', () => {
    render(<TrendChart rows={rows} classes={['planned', 'unplanned']} unit="s" />);
    expect((last('XAxis').tickFormatter as (value: unknown) => string)('17 Oct 2026')).toBe('17 Oct');
    expect(screen.getByText(/for 1 period,/)).toBeInTheDocument();
  });
});
