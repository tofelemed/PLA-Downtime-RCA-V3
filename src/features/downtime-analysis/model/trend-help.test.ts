import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { trendHelp, trendTitle } from './trend-help';

const linesOf = (help: CardHelpContent) => help.sections.flatMap((section) => section.lines ?? []);

/** Page 13 ruling 19: the trend names its measure and grain; owner 13 Dec 2026 (round 3): its "?" is the formula only. */
describe('trend title and help', () => {
  it('the title names the measure and the grain', () => {
    expect(trendTitle('s', 'day')).toBe('Downtime by day');
    expect(trendTitle('count', 'shift')).toBe('Stops by shift');
    expect(trendTitle('s', 'month')).toBe('Downtime by month');
  });

  it('one formula section: the bar, the allocation and the micro-stop rule', () => {
    const help = trendHelp({ grain: 'day' });
    expect(help.title).toBe('About downtime by day');
    expect(help.sections.map((section) => section.heading)).toEqual(['Formula']);
    expect(linesOf(help)).toEqual([
      'Bar = Planned + Unplanned + External + Not classified stop time in the day; a stop is clipped to each day',
      'Each stop second is charged once, to one cause',
      'Micro-stops are left out unless “Include micro-stops” is ticked',
    ]);
  });

  it('frequency counts stops starting in the step; by shift a line per shift', () => {
    expect(linesOf(trendHelp({ grain: 'week', unit: 'count' }))[0]).toBe('Bar = Planned + Unplanned + External + Not classified stops starting in the week');
    expect(linesOf(trendHelp({ grain: 'shift' }))[0]).toBe('Line = the chosen class’s stop time in each shift of the production day');
    expect(linesOf(trendHelp({ grain: 'month', unit: 'count' }))).not.toContain('Each stop second is charged once, to one cause');
  });
});
