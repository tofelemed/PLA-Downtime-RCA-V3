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
  return { ResponsiveContainer: part('Container'), BarChart: part('Chart'), Bar: part('Bar'), XAxis: part('XAxis'), YAxis: part('YAxis'), Tooltip: part('Tooltip'), CartesianGrid: () => null };
});
vi.mock('react-router-dom', async (original) => ({ ...(await original<typeof import('react-router-dom')>()), useNavigate: () => navigate }));

const { LossParetoBars, PARETO_BARS } = await import('./loss-pareto-bars');
const { paretoNameLines, paretoNameWidth, paretoPlotHeight } = await import('./pareto-layout');
const { ParetoNameTick } = await import('./pareto-name-tick');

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

  it(`draws at most ${PARETO_BARS} bars, each in a 36 px row: the plot grows with the bars up to 392 px (owner 13 Dec 2026, round 2)`, () => {
    draw(Array.from({ length: 14 }, (_, i) => group(`K${i}`, `K${i} A very long reason name that does not fit`, String(100 - i))));
    expect(last('Chart').data as unknown[]).toHaveLength(PARETO_BARS);
    expect(last('Chart').barSize).toBe(18);
    expect(last('Container').height).toBe(392);
    expect(paretoPlotHeight(1)).toBe(120);
    expect(paretoPlotHeight(5)).toBe(212);
  });

  it('a name reads on up to two lines of whole words, the rest cut with "…"; the label keeps the full name as its title', () => {
    expect(paretoNameLines('MECH-GEARBOX Gearbox failure')).toEqual(['MECH-GEARBOX Gearbox failure']);
    expect(paretoNameLines('ELEC-DRIVE Main extruder drive tripped on overcurrent during the restart')).toEqual(['ELEC-DRIVE Main extruder drive', 'tripped on overcurrent during…']);
    expect(paretoNameLines('A-VERY-LONG-CODE-WITHOUT-ANY-SPACES-AT-ALL')[0]).toHaveLength(30);
    const { container } = render(<svg><ParetoNameTick x={200} y={50} payload={{ value: 'ELEC-DRIVE Main extruder drive tripped on overcurrent during the restart' }} /></svg>);
    expect(container.querySelectorAll('tspan')).toHaveLength(2);
    expect(container.querySelector('title')).toHaveTextContent('ELEC-DRIVE Main extruder drive tripped on overcurrent during the restart');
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

  it('the name column fits the names (owner 14 Dec 2026): short names start the plot near the card edge, long ones stop at 220 px', () => {
    draw([group('A', 'Extruder', '68'), group('B', 'Pelletizer', '14')]);
    expect(last('YAxis').width).toBe(paretoNameWidth(['Extruder', 'Pelletizer']));
    expect(paretoNameWidth(['Extruder', 'Pelletizer'])).toBe(82);
    expect(paretoNameWidth(['A'])).toBe(48);
    expect(paretoNameWidth(['P-101 Main extruder feed pump tripped on high pressure'])).toBe(215);
    expect(paretoNameWidth(['Polyethylene-extruder-main-feed-pump-trip'])).toBe(220);
  });

  it('nothing to draw: no chart at all', () => {
    const { container } = draw([group('D', 'D', null)]);
    expect(container).toBeEmptyDOMElement();
  });
});
