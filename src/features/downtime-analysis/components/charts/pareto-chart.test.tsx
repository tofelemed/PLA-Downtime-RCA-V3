import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { DowntimeGroupView } from '@/api/v2/types/reports';

interface TooltipProps {
  separator?: string;
  formatter?: (value: unknown, name: string, item: { dataKey?: unknown; payload?: unknown }) => [string, string];
}

const tooltip: { props: TooltipProps | null } = { props: null };

// jsdom has no layout: the chart parts render markers so the value labels and the tooltip's wiring can be read
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ComposedChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Bar: ({ children, name }: { children?: ReactNode; name?: string }) => <div data-testid="pareto-bars" data-name={name}>{children}</div>,
  Line: ({ name }: { name?: string }) => <span data-testid="pareto-line" data-name={name} />,
  LabelList: () => <span data-testid="pareto-value-labels" />,
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: (props: TooltipProps) => {
    tooltip.props = props;
    return null;
  },
}));

const { ParetoChart } = await import('./pareto-chart');

const GROUPS: DowntimeGroupView[] = [
  { key: 'speed', label: 'SPEED-LOSS Reduced extrusion rate', value: '190800', share: '0.78', cumulativeShare: '0.78', periods: 30 },
  { key: 'feed', label: 'FEED-STARVED No upstream feed', value: '53940', share: '0.22', cumulativeShare: '1', periods: 30 },
];

function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

const draw = () => render(<ParetoChart groups={GROUPS} unit="s" labelOf={(group) => group.label ?? 'Not coded'} onBar={() => undefined} />);

afterEach(() => {
  tooltip.props = null;
  vi.unstubAllGlobals();
});

/** Page 15 screenshot check F2: value labels on the bars from 640 px only; the stacked table carries the figures on phones. */
describe('ParetoChart value labels', () => {
  it('labels the bars from 640 px', () => {
    viewport(1440);
    draw();
    expect(screen.getByTestId('pareto-value-labels')).toBeInTheDocument();
  });

  it('draws no value labels on a 390 px phone', () => {
    viewport(390);
    draw();
    expect(screen.queryByTestId('pareto-value-labels')).toBeNull();
    expect(screen.getByTestId('pareto-bars')).toBeInTheDocument();
  });
});

/** Page 15 screenshot check F1: the tooltip in words — "Downtime 14 h 59 min", "Cumulative share 100.0 %". */
describe('ParetoChart tooltip', () => {
  it('names the series and joins name and figure with a space', () => {
    viewport(1440);
    draw();
    expect(screen.getByTestId('pareto-bars')).toHaveAttribute('data-name', 'Downtime');
    expect(screen.getByTestId('pareto-line')).toHaveAttribute('data-name', 'Cumulative share');
    const props = tooltip.props as TooltipProps;
    expect(props.separator).toBe(' ');
    const payload = { group: GROUPS[1] };
    expect(props.formatter?.(53940, 'Downtime', { dataKey: 'value', payload })).toEqual(['14 h 59 min', 'Downtime']);
    expect(props.formatter?.(100, 'Cumulative share', { dataKey: 'cumulative', payload })).toEqual(['100.0 %', 'Cumulative share']);
  });
});
