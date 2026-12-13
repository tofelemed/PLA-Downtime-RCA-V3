import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LossTreeGroupView } from '@/api/v2/types/pla-analytics';

const seen = vi.hoisted(() => ({ parts: [] as Array<{ type: string; props: Record<string, unknown> }> }));
const navigate = vi.hoisted(() => vi.fn());

// jsdom has no layout: every chart part records its props, so the data, fill and axes can be read
vi.mock('recharts', () => {
  const part = (type: string) => (props: Record<string, unknown> & { children?: ReactNode }) => {
    seen.parts.push({ type, props });
    return <div data-part={type}>{props.children}</div>;
  };
  return { ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>, BarChart: part('Chart'), Bar: part('Bar'), XAxis: part('XAxis'), YAxis: part('YAxis'), Tooltip: part('Tooltip'), CartesianGrid: () => null };
});
vi.mock('react-router-dom', async (original) => ({ ...(await original<typeof import('react-router-dom')>()), useNavigate: () => navigate }));

const { LossParetoBars, PARETO_BARS } = await import('./loss-pareto-bars');

const group = (key: string | null, label: string | null, amount: string | null) => ({ key, label, unit: 't', amount, share: '0.1', cumulativeShare: '0.1', lines: 1, eventLines: 1, status: 'quantity', reasons: [] }) as unknown as LossTreeGroupView;
const last = (type: string) => seen.parts.filter((part) => part.type === type).at(-1)?.props as Record<string, unknown>;
const draw = (groups: LossTreeGroupView[]) => render(<MemoryRouter><LossParetoBars groups={groups} unit="t" metric="qty" linkOf={(g) => (g.key ? `/events?reasons=${g.key}` : null)} /></MemoryRouter>);

beforeEach(() => {
  seen.parts = [];
  navigate.mockReset();
});

describe('Loss tree Pareto bars (owner 13 Dec 2026: fix visualization)', () => {
  it('horizontal bars in the loss red, largest first in the server order; unvalued, zero and negative groups are not drawn', () => {
    draw([group('A', 'A Pump trip', '68'), group('B', 'B Gearbox', '0'), group('C', null, '14'), group('D', 'D', null), group('E', 'E Gain', '-3')]);
    expect(last('Chart').layout).toBe('vertical');
    expect((last('Chart').data as Array<{ name: string }>).map((point) => point.name)).toEqual(['A Pump trip', 'Not coded']);
    expect(last('Bar').fill).toBe('hsl(var(--chart-danger))');
    expect(screen.getByTestId('loss-pareto-chart')).toHaveAccessibleName('Bar chart of the 2 largest loss groups in t, largest first; the table lists every group with its figure.');
  });

  it(`draws at most ${PARETO_BARS} bars; a long name is shortened on the axis only`, () => {
    draw(Array.from({ length: 14 }, (_, i) => group(`K${i}`, `K${i} A very long reason name that does not fit`, String(100 - i))));
    expect(last('Chart').data as unknown[]).toHaveLength(PARETO_BARS);
    const tick = (last('YAxis').tickFormatter as (value: unknown) => string)('K0 A very long reason name that does not fit');
    expect(tick.endsWith('…')).toBe(true);
    expect(tick.length).toBeLessThanOrEqual(26);
  });

  it('a bar opens the records of its row; a bar without a list opens nothing', () => {
    draw([group('A', 'A Pump trip', '68'), group(null, null, '14')]);
    const click = last('Bar').onClick as (point: { payload?: unknown }) => void;
    const [coded, notCoded] = last('Chart').data as unknown[];
    click({ payload: coded });
    click({ payload: notCoded });
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/events?reasons=A');
  });

  it('nothing to draw: no chart at all', () => {
    const { container } = draw([group('D', 'D', null)]);
    expect(container).toBeEmptyDOMElement();
  });
});
