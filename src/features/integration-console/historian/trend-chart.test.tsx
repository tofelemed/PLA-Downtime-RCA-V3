import { cloneElement, type ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { TrendChart } from './trend-chart';

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return { ...actual, ResponsiveContainer: ({ children }: { children: ReactElement }) => cloneElement(children, { width: 800, height: 320 }) };
});

const FROM = Date.parse('2026-10-17T00:00:00Z');
const TO = Date.parse('2026-10-18T06:00:00Z');
const point = (hours: number, value: number) => ({ t: FROM + hours * 3_600_000, value });

// UI review 59.6 (fix round 9): the axis is the chosen period on a time scale, the date marked where the day changes
describe('the historian trend chart', () => {
  it('ticks the period on the plant clock: thinned, "18 Oct" where the day changes, no unmarked midnight', () => {
    const { container } = render(
      <TrendChart
        series={[{ id: 's1', name: 'EXT1-Throughput', segments: [[point(2, 900), point(12, 1200), point(29, 1600)]], gaps: [] }]}
        timezone="Asia/Tehran"
        multiDay={false}
        span={{ from: FROM, to: TO }}
      />,
    );
    const ticks = [...container.querySelectorAll('.recharts-xAxis .recharts-cartesian-axis-tick-value')].map((tick) => tick.textContent);
    expect(ticks).toEqual(['06:00', '12:00', '18:00', '18 Oct', '06:00']);
    expect(ticks).not.toContain('00:00');
  });
});
