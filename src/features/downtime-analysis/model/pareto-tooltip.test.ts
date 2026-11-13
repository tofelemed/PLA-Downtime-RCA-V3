import { describe, expect, it } from 'vitest';
import { PARETO_TOOLTIP_SEPARATOR, paretoTooltipEntry } from './pareto-tooltip';

const point = { group: { key: 'feed', label: 'FEED-STARVED No upstream feed', value: '53940', share: '0.081', cumulativeShare: '0.946', periods: 30 } };
const counted = { group: { ...point.group, value: '37' } };
const line = ([value, name]: [string, string]) => `${name}${PARETO_TOOLTIP_SEPARATOR}${value}`;

/** Page 15 screenshot check F1: the tooltip names its figures in words, never a data key or " : ". */
describe('Pareto tooltip lines', () => {
  it('names the bar by its measure and the line as the cumulative share', () => {
    expect(line(paretoTooltipEntry('value', point, 's'))).toBe('Downtime 14 h 59 min');
    expect(line(paretoTooltipEntry('value', counted, 'count'))).toBe('Stops 37');
    expect(line(paretoTooltipEntry('cumulative', point, 's'))).toBe('Cumulative share 94.6 %');
  });

  it('never shows the data key or the default separator', () => {
    for (const entry of [paretoTooltipEntry('value', point, 's'), paretoTooltipEntry('cumulative', point, 'count')]) {
      expect(line(entry)).not.toMatch(/value|cumulative :| : /);
    }
    expect(PARETO_TOOLTIP_SEPARATOR).toBe(' ');
  });

  it('a missing cumulative share reads "—", never 0 %', () => {
    expect(line(paretoTooltipEntry('cumulative', { group: { ...point.group, cumulativeShare: null } }, 's'))).toBe('Cumulative share —');
  });
});
