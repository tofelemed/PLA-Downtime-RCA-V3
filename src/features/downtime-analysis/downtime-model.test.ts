import { describe, expect, it } from 'vitest';
import { reportKey } from '@/api/v2/queries/reports';
import type { CodeView } from '@/api/v2/types/codes-admin';
import type { ProductionEventView } from '@/api/v2/types/events';
import type { DowntimeGroupView, KpiAggregateView, ReliabilityRowView } from '@/api/v2/types/reports';
import { downtimeQuery, parseFilters, previousWindow, reportBase, toSearchParams } from './model/downtime-filters';
import { CALENDAR_TILES, formatCount, formatRatio, hasUnknownTime, reasonText, REPAIR_COLUMNS, SUMMARY_TILES } from './model/kpi-display';
import { barAction, drillEventQuery, paretoQuery, subtreeIds } from './model/reason-drill';
import { boundaryLeft, oldestStart, segmentText, timelineRows } from './model/timeline';
import { trendRows } from './model/trend-rows';

const NOW = Date.parse('2026-10-09T12:00:00.000Z');
const URL_A = 'from=2026-10-01T00%3A00%3A00.000Z&to=2026-10-08T00%3A00%3A00.000Z&window=Last+7+days&units=u2,u1&class=unplanned&reasons=r1';

const code = (id: string, parentId: string | null, path: string): CodeView =>
  ({ id, parentId, path, code: id.toUpperCase(), name: id, level: path.split('/').length - 1, active: true }) as CodeView;
const CODES = [code('mech', null, 'mech'), code('brg', 'mech', 'mech/brg'), code('seal', 'mech', 'mech/seal'), code('elec', null, 'elec')];
const group = (key: string | null, value = '60'): DowntimeGroupView => ({ key, label: key, value, share: '0.5', cumulativeShare: '1', periods: 1 });
const kpi = (metric: string, value: string | null, reason: string | null = null): KpiAggregateView => ({
  metric, numerator: value, denominator: null, value, unit: 's', quality: value === null ? 'unavailable' : 'ok', reason, rows: 1, missing: 0,
});

describe('Downtime Analysis filters in the URL (plan 3.3 step 1)', () => {
  it('round-trips through the search params; units sorted, defaults left out', () => {
    const filters = parseFilters(new URLSearchParams(URL_A), NOW);
    expect(filters).toMatchObject({ unitIds: ['u1', 'u2'], scheduleClass: 'unplanned', metric: 'duration', trendBy: 'day', reasonPath: ['r1'] });
    const again = parseFilters(toSearchParams(filters), NOW + 60_000);
    expect(again).toEqual(filters);
    expect(toSearchParams(filters).has('metric')).toBe(false);
  });

  it('a missing or reversed window falls back to the last 30 days ending when the page opened', () => {
    const filters = parseFilters(new URLSearchParams('from=2026-10-08T00:00:00Z&to=2026-10-01T00:00:00Z&metric=cost'), NOW);
    expect(filters.to).toBe(new Date(NOW).toISOString());
    expect(Date.parse(filters.to) - Date.parse(filters.from)).toBe(30 * 86_400_000);
    expect(filters.metric).toBe('duration');
  });

  it('report requests: the shared base plus the grouping; unset options are omitted', () => {
    const filters = parseFilters(new URLSearchParams(URL_A), NOW);
    expect(downtimeQuery(filters, 'asset', { metric: 'frequency' })).toEqual({
      from: '2026-10-01T00:00:00.000Z', to: '2026-10-08T00:00:00.000Z', unitIds: ['u1', 'u2'], groupBy: 'asset', metric: 'frequency', scheduleClass: 'unplanned',
    });
    expect(downtimeQuery(filters, 'oee', { scheduleClass: 'all' })).not.toHaveProperty('scheduleClass');
    expect(paretoQuery(filters)).toMatchObject({ groupBy: 'reasonChild', parentReasonId: 'r1' });
    expect(paretoQuery({ ...filters, reasonPath: [] })).toMatchObject({ groupBy: 'reasonLevel1' });
    expect(paretoQuery({ ...filters, reasonPath: [] })).not.toHaveProperty('parentReasonId');
  });

  it('T24: the same URL gives the same report keys; every widget shares scope, window and run selection', () => {
    const a = parseFilters(new URLSearchParams(URL_A), NOW);
    const b = parseFilters(new URLSearchParams(URL_A.replace('units=u2,u1', 'units=u1,u2')), NOW + 5_000);
    const header = reportKey('t1', 'downtime', downtimeQuery(a, 'oee', { scheduleClass: 'all', metric: 'duration' }), 'UTC');
    const tiles = reportKey('t1', 'downtime', downtimeQuery(b, 'oee', { scheduleClass: 'all', metric: 'duration' }), 'UTC');
    expect(tiles).toEqual(header);
    const pareto = reportKey('t1', 'downtime', paretoQuery(a), 'UTC');
    const assets = reportKey('t1', 'downtime', downtimeQuery(a, 'asset'), 'UTC');
    expect(pareto.slice(0, 6)).toEqual(header.slice(0, 6));
    expect(assets.slice(0, 6)).toEqual(header.slice(0, 6));
    expect(pareto[8]).toBe(header[8]);
    expect(reportBase(a)).toEqual(reportBase(b));
  });

  it('previous window has the same length and ends where the chosen one starts', () => {
    const filters = parseFilters(new URLSearchParams(URL_A), NOW);
    const previous = previousWindow(filters);
    expect(previous.to).toBe(filters.from);
    expect(previous.from).toBe('2026-09-24T00:00:00.000Z');
  });

  it('the previous window is chosen dates (page 16 ruling 15): no "Previous last …" label, its drill opens chosen dates', () => {
    const rolling = parseFilters(new URLSearchParams('window=30d&units=u1'), Date.parse('2026-11-12T02:30:00.000Z'));
    const previous = previousWindow(rolling);
    expect(previous.windowLabel).toBe('Chosen dates');
    expect(previous.relativeWindow).toBeNull();
    expect(previous.from).toBe('2026-09-13T02:30:00.000Z');
    expect(previous.to).toBe(rolling.from);
  });
});

describe('KPI labels and formatting (KPI05–KPI08)', () => {
  it('ratios move the decimal point on the digits; counts drop the scale', () => {
    expect(formatRatio('0.875')).toBe('87.5 %');
    expect(formatRatio('1')).toBe('100.0 %');
    expect(formatRatio('0.0000000001', 2)).toBe('0.00 %');
    expect(formatRatio(null)).toBe('—');
    expect(formatCount('3.0000000000')).toBe('3');
  });

  it('server reasons become text; unclassified stop time above zero flags an incomplete planned / unplanned split', () => {
    expect(reasonText('no_failures')).toBe('No failures in the window');
    expect(reasonText('custom_reason')).toBe('custom reason');
    // 5.12 (O3): P and OEE while unknown state time is in the run
    expect(reasonText('unknown_time_in_run')).toBe('Provisional: output during unknown state time');
    expect(hasUnknownTime([kpi('unknown_time', '0')])).toBe(false);
    expect(hasUnknownTime([kpi('unknown_time', '120')])).toBe(true);
  });

  it('DT-07: calendar total, in-schedule downtime and external downtime are separate tiles', () => {
    const metrics = SUMMARY_TILES.map((tile) => tile.metric);
    expect(metrics.slice(0, 2)).toEqual(['downtime_total', 'downtime_in_schedule']);
    expect(metrics).toContain('downtime_external');
    expect(SUMMARY_TILES[0].note).toMatch(/calendar/);
  });

  it('SME D12: a coding-coverage tile states the pilot targets', () => {
    const tile = SUMMARY_TILES.find((entry) => entry.metric === 'coded_downtime_ratio');
    expect(tile).toMatchObject({ title: 'Stop time coded', kind: 'ratio' });
    expect(tile?.note).toMatch(/95 %.*99 %/);
  });

  it('7.5 (D-P7-4): coded share leaves micro-stops out; MTBF states the one failure definition', () => {
    const coded = SUMMARY_TILES.find((entry) => entry.metric === 'coded_downtime_ratio');
    expect(coded?.note).toContain('Micro-stops are not coded by hand and are not counted');
    const mtbf = CALENDAR_TILES.find((entry) => entry.metric === 'mtbf');
    expect(mtbf?.note).toContain(
      'Failures: unplanned or not-classified stops with a failure mode or critical / degraded severity, and failure work orders; one per incident; incipient and micro-stops excluded',
    );
    expect(CALENDAR_TILES.find((entry) => entry.metric === 'downtime_unplanned')?.note).toBe('Stops classed unplanned or not classified');
  });

  it('SME D10: mean active repair time and mean time to restore production side by side', () => {
    const row = (mttr: string | null): ReliabilityRowView => ({
      unitId: 'u1', assetId: null, label: null, exposureSeconds: '3600', failures: '0',
      mtbf: kpi('mtbf', null, 'no_failures'), meanDowntimeToRestore: kpi('mean_downtime_to_restore', '600'), mttr: kpi('mttr', mttr, mttr ? null : 'repair_evidence_missing'),
    });
    expect(REPAIR_COLUMNS.map((column) => column.title)).toEqual(['Mean active repair time (MTTR)', 'Mean time to restore production']);
    const [mttr, restore] = REPAIR_COLUMNS;
    expect(mttr.view(row('300')).value).toBe('300');
    expect(restore.view(row('300')).value).toBe('600');
    expect(mttr.view(row(null))).toMatchObject({ value: null, reason: 'repair_evidence_missing' });
    expect(restore.view(row(null)).value).toBe('600');
  });
});

describe('Reason drill-down and drill-through (AN01)', () => {
  it('a bar with children drills; a leaf, the parent level or "not coded" lists events', () => {
    expect(barAction(group('mech'), [], CODES)).toEqual({ kind: 'drill', reasonId: 'mech' });
    expect(barAction(group('brg'), ['mech'], CODES)).toEqual({ kind: 'events', reasonId: 'brg' });
    expect(barAction(group('mech'), ['mech'], CODES)).toEqual({ kind: 'events', reasonId: 'mech' });
    expect(barAction(group(null), [], CODES)).toEqual({ kind: 'events', reasonId: null });
  });

  it('the event list uses the same units, window and class, and the bar subtree', () => {
    const filters = parseFilters(new URLSearchParams(URL_A), NOW);
    expect(subtreeIds('mech', CODES)).toEqual(['brg', 'mech', 'seal']);
    expect(drillEventQuery(filters, 'mech', CODES)).toMatchObject({
      from: filters.from, to: filters.to, unitIds: ['u1', 'u2'], scheduleClasses: ['unplanned'], reasonIds: ['brg', 'mech', 'seal'], physicalTypes: ['downtime'],
    });
    expect(drillEventQuery(filters, null, CODES)).toMatchObject({ codingStates: ['uncoded'] });
  });
});

describe('Trend and timeline layout (no aggregation)', () => {
  it('trend rows line up the class series by site-local key, values placed not summed', () => {
    const rows = trendRows([
      { scheduleClass: 'planned', groups: [group('2026-10-02', '60'), group('2026-10-01', '30')] },
      { scheduleClass: 'unplanned', groups: [group('2026-10-01', '90'), group(null, '5')] },
    ]);
    expect(rows).toEqual([
      { key: '2026-10-01', label: '2026-10-01', values: { planned: '30', unplanned: '90' } },
      { key: '2026-10-02', label: '2026-10-02', values: { planned: '60' } },
    ]);
  });

  it('timeline clips events to the window; running stops end at the server as-of; unknown is flagged', () => {
    const event = (id: string, start: string, end: string | null, scheduleClass = 'unplanned') =>
      ({ id, unitId: 'u1', startTime: start, endTime: end, isOpen: end === null, asOf: '2026-10-01T12:00:00.000Z', classification: { scheduleClass } }) as ProductionEventView;
    const [row] = timelineRows(
      [event('a', '2026-09-30T23:00:00.000Z', '2026-10-01T06:00:00.000Z'), event('b', '2026-10-01T09:00:00.000Z', null, 'unknown')],
      { from: '2026-10-01T00:00:00.000Z', to: '2026-10-02T00:00:00.000Z' },
      () => 'Kiln 1',
    );
    expect(row.segments.map((s) => [s.event.id, s.left, s.width, s.unknown, s.open])).toEqual([
      ['a', 0, 25, false, false],
      ['b', 37.5, 12.5, true, true],
    ]);
  });

  const DAY = { from: '2026-10-01T00:00:00.000Z', to: '2026-10-02T00:00:00.000Z' };
  const stopOn = (id: string, unitId: string, start: string, patch: Partial<ProductionEventView> = {}) =>
    ({
      id, unitId, startTime: start, endTime: new Date(Date.parse(start) + 600_000).toISOString(), isOpen: false, durationSeconds: 600, elapsedSeconds: 600,
      asOf: DAY.to, reasonCodeId: 'r1', classification: { physicalType: 'downtime', scheduleClass: 'unplanned' }, states: { physical: 'closed', coding: 'coded', rca: 'none' }, ...patch,
    }) as ProductionEventView;

  it('rows by unit name, then id (ruling 19)', () => {
    const names: Record<string, string> = { u1: 'Zeta line', u2: 'Alpha line', u3: 'Alpha line' };
    const rows = timelineRows([stopOn('a', 'u1', '2026-10-01T01:00:00.000Z'), stopOn('b', 'u3', '2026-10-01T02:00:00.000Z'), stopOn('c', 'u2', '2026-10-01T03:00:00.000Z')], DAY, (id) => names[id]);
    expect(rows.map((row) => row.unitId)).toEqual(['u2', 'u3', 'u1']);
  });

  it('an edge bar stays inside the row (ruling 19)', () => {
    const [row] = timelineRows([stopOn('edge', 'u1', '2026-10-01T23:59:00.000Z')], DAY, () => 'Kiln 1');
    const [segment] = row.segments;
    expect(segment.width).toBeCloseTo(0.4, 6);
    expect(segment.left + segment.width).toBeCloseTo(100, 6);
  });

  it('segment text: unit, start, duration or elapsed time, class, reason or Not coded (ruling 20)', () => {
    const fmt = { unitName: () => 'HDPE Extruder 1', dateTime: () => '29 Oct 09:30', duration: (s: number | null) => (s === 4800 ? '1 h 20 min' : '12 min'), reasonName: () => 'ELEC-TRIP · Electrical trip' };
    expect(segmentText(stopOn('a', 'u1', DAY.from), fmt)).toBe('HDPE Extruder 1 · 29 Oct 09:30 · 12 min · Unplanned · ELEC-TRIP · Electrical trip');
    const open = stopOn('b', 'u1', DAY.from, { isOpen: true, endTime: null, durationSeconds: null, elapsedSeconds: 4800, reasonCodeId: null, states: { physical: 'open', coding: 'uncoded', rca: 'none' } });
    expect(segmentText(open, fmt)).toBe('HDPE Extruder 1 · 29 Oct 09:30 · Ongoing 1 h 20 min · Unplanned · Not coded');
    const unclassed = stopOn('c', 'u1', DAY.from, { classification: { physicalType: 'downtime', scheduleClass: 'unknown' } as ProductionEventView['classification'] });
    expect(segmentText(unclassed, fmt)).toContain(' · Not classified · ');
  });

  it('the oldest loaded start and where it sits on the window (ruling 17)', () => {
    expect(oldestStart([stopOn('a', 'u1', '2026-10-01T12:00:00.000Z'), stopOn('b', 'u1', '2026-10-01T06:00:00.000Z')])).toBe('2026-10-01T06:00:00.000Z');
    expect(oldestStart([])).toBeNull();
    expect(boundaryLeft('2026-10-01T06:00:00.000Z', DAY)).toBeCloseTo(25, 6);
    expect(boundaryLeft('2026-09-30T06:00:00.000Z', DAY)).toBeNull();
    expect(boundaryLeft(null, DAY)).toBeNull();
  });
});
