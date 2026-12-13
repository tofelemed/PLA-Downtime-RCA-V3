import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import type { WaterfallBarView } from '@/api/v2/types/period-overview';

interface MockPoint {
  bar: WaterfallBarView;
  valueText: string;
}

// jsdom has no layout: the chart parts render their props so the bars' fills and value labels can be read
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  BarChart: ({ data, children }: { data: MockPoint[]; children: ReactNode }) => (
    <div>
      {data.map((point) => (
        <span key={point.bar.key} data-testid="waterfall-value-label" data-key={point.bar.key}>
          {point.valueText}
        </span>
      ))}
      {children}
    </div>
  ),
  Bar: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Cell: ({ fill }: { fill: string }) => <span data-testid="waterfall-cell" data-fill={fill} />,
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  LabelList: () => null,
}));

const { WaterfallChart } = await import('./waterfall-chart');

const BARS: WaterfallBarView[] = [
  { key: 'target', label: 'Plan target', kind: 'total', delta: null, start: '0', end: '1392' },
  { key: 'availability', label: 'Availability loss', kind: 'step', delta: '-121', start: '1392', end: '1271' },
  { key: 'gain', label: 'Gain', kind: 'step', delta: '4', start: '1271', end: '1275' },
  { key: 'over_accounted', label: 'Over-accounted', kind: 'step', delta: '115.3', start: '1275', end: '1390.3' },
  { key: 'actual', label: 'Actual (good)', kind: 'total', delta: null, start: '0', end: '1390.3' },
];

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
}

const renderChart = () => render(<MemoryRouter><WaterfallChart bars={BARS} uom="t" /></MemoryRouter>);
const fills = () => screen.getAllByTestId('waterfall-cell').map((cell) => cell.getAttribute('data-fill'));
const labels = () => screen.getAllByTestId('waterfall-value-label').map((label) => label.textContent);

describe('Waterfall chart (owner D16: two chart changes only)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('Over-accounted is drawn in the loss colour, never the gain colour (UI review 1.9)', () => {
    viewport(1440);
    renderChart();
    expect(fills()).toEqual(['hsl(var(--chart-8))', 'hsl(var(--chart-danger))', 'hsl(var(--chart-success))', 'hsl(var(--chart-danger))', 'hsl(var(--chart-8))']);
  });

  it('from 640 px every bar carries its value label, without trailing zeros (owner 9 Dec 2026)', () => {
    viewport(1440);
    renderChart();
    expect(labels()).toEqual(['1,392', '-121', '4', '115.3', '1,390.3']);
  });

  it('below 640 px only the two total bars carry value labels; the figures stay in the values table and tooltips (UI review 1.8)', () => {
    viewport(390);
    renderChart();
    expect(labels()).toEqual(['1,392', '', '', '', '1,390.3']);
  });
});
