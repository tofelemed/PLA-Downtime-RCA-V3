import { describe, expect, it } from 'vitest';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { breakdownLabel, countedAtOriginText, originDrillNote, originStopsHref, originTick } from './breakdown-label';
import { paretoAxisLabel } from './reason-drill';
import type { DowntimeFilters } from './downtime-filters';

const group = (over: Partial<DowntimeGroupView>): DowntimeGroupView => ({
  key: null,
  label: null,
  origin: null,
  value: '7200',
  share: '1',
  cumulativeShare: '1',
  periods: 1,
  ...over,
});

const POLY1 = { kind: 'upstream_starvation' as const, unitId: 'u-poly1', unitCode: 'POLY1', ongoing: false };
const FILTERS = { unitIds: ['u-ext1'], from: '2026-11-03', to: '2026-11-04' } as unknown as DowntimeFilters;

describe('derived starvation in the downtime breakdowns (7.7d, D-P7-9)', () => {
  it('the origin group reads "Starved by upstream (derived) — POLY1", "· Ongoing" while the upstream stop is open', () => {
    expect(breakdownLabel(group({ origin: POLY1 }), new Map())).toBe('Starved by upstream (derived) — POLY1');
    expect(breakdownLabel(group({ origin: { ...POLY1, ongoing: true } }), new Map())).toBe('Starved by upstream (derived) — POLY1 · Ongoing');
  });

  it('the chart tick of an origin row names the upstream unit, never a cut "Starved by upstrea…"', () => {
    expect(originTick('Starved by upstream (derived) — POLY1 · Ongoing')).toBe('Starved: POLY1');
    expect(originTick('MECH · Gearbox')).toBeNull();
    expect(paretoAxisLabel('Starved by upstream (derived) — POLY1')).toBe('Starved: POLY1');
    expect(paretoAxisLabel('Starved by upstream (derived) — EXTRUDER-LINE-12')).toBe('Starved: EXTRUDER…');
  });

  it('a null key without an origin reads "Not coded"; a coded group its library name, else the server label', () => {
    expect(breakdownLabel(group({}), new Map())).toBe('Not coded');
    expect(breakdownLabel(group({ key: 'r1', label: 'R1 Server' }), new Map([['r1', 'R1 · Library']]))).toBe('R1 · Library');
    expect(breakdownLabel(group({ key: 'r2', label: 'R2 Server' }), new Map())).toBe('R2 Server');
  });

  it("the drill lists POLY1's stops over the same window, with the note on first-out", () => {
    const href = originStopsHref(FILTERS, POLY1);
    expect(href).toContain('/events?');
    expect(href).toContain('kinds=downtime');
    expect(href).toContain('u-poly1');
    expect(href).not.toContain('u-ext1');
    expect(href).toContain('2026-11-03');
    expect(href).toContain('2026-11-04');
    expect(originDrillNote(POLY1)).toBe("POLY1's stop durations can exceed the seconds charged here: first-out charges only what no earlier cause took");
  });

  it('the starvation counted at the origin reads "Starved by upstream (derived) — counted at POLY1"', () => {
    expect(countedAtOriginText({ originUnitId: 'u-poly1', originUnitCode: 'POLY1', seconds: '7200' })).toBe(
      'Starved by upstream (derived) — counted at POLY1',
    );
  });
});
