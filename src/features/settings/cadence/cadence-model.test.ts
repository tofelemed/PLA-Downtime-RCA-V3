import { describe, expect, it } from 'vitest';
import { EXT1_CADENCE_VIEWS, EXT1_PROPOSAL } from './cadence-fixtures';
import { cadenceTimeline, modeLabel, previewText, timelineText } from './cadence-model';

const GREGORIAN = { calendar: 'gregorian' as const };

describe('cadence model (4.10b, F10)', () => {
  it('the timeline of Extruder1 reads shift from 1 Nov, day 4 Nov, shift from 5 Nov; the in-force row is the server’s', () => {
    expect(cadenceTimeline(EXT1_CADENCE_VIEWS, 'g2').map((s) => [s.fromDate, s.toDate, s.grain, s.inForce])).toEqual([
      ['2026-11-01', '2026-11-04', 'shift', false],
      ['2026-11-04', '2026-11-05', 'day', true],
      ['2026-11-05', null, 'shift', false],
    ]);
    expect(cadenceTimeline(EXT1_CADENCE_VIEWS, null).some((s) => s.inForce)).toBe(false);
  });

  it('reads as one line of text; an open proposal is listed after the approved rows, not in the text', () => {
    const segments = cadenceTimeline([...EXT1_CADENCE_VIEWS, EXT1_PROPOSAL], 'g3');
    expect(timelineText(segments, GREGORIAN)).toBe('Per shift from 1 Nov 2026 · per day 4 Nov 2026 · per shift from 5 Nov 2026');
    expect(segments.at(-1)).toMatchObject({ id: 'g4', state: 'proposed', toDate: '2026-11-07' });
    expect(timelineText([], GREGORIAN)).toBe('Per shift (no PLA cadence set)');
  });

  it('labels a unit from the server’s unit block only', () => {
    expect(modeLabel({ lossBasis: 'declared', grain: 'day' })).toBe('Declared · per day');
    expect(modeLabel({ lossBasis: 'declared', grain: 'shift' })).toBe('Declared · per shift');
    expect(modeLabel({ lossBasis: 'computed', grain: 'shift' })).toBe('Computed · per shift');
  });

  it('the preview names the days (end exclusive), the periods to rebuild and the open revisions', () => {
    expect(previewText({ fromDate: '2026-11-04', toDate: '2026-11-05', currentPeriods: 2, openRevisions: 1 }, GREGORIAN)).toBe('4 Nov 2026: 2 periods to rebuild, 1 open revision');
    expect(previewText({ fromDate: '2026-11-04', toDate: null, currentPeriods: 0, openRevisions: 0 }, GREGORIAN)).toBe('From 4 Nov 2026: 0 periods to rebuild, 0 open revisions');
  });
});
