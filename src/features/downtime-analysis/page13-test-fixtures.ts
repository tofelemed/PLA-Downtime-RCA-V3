import { addCalendarDays } from '@/lib/dates';
import { plantClockReply } from '@/test/plant-clock-view';

/**
 * Page 13 test world: HDPE-TRAIN's live downtime bundle of the sample (all units, production days 13 Oct – 11 Nov
 * 2026, Include drafts, as of 12 Nov 02:28 plant time), formatted as the page formats it. `planned` is the schedule
 * class chosen (illustrative), `empty` a window with no calculated period.
 */
export const FROM = '2026-10-13T02:30:00.000Z';
export const TO = '2026-11-12T02:30:00.000Z';
export const WINDOW = `from=${FROM}&to=${TO}&window=Chosen%20dates&units=u1`;
export const RUNS = Array.from({ length: 42 }, (_, i) => `run-${i + 1}`);

export interface WorldState {
  provisional: boolean;
  empty: boolean;
  /** one stop is open on HDPE Extruder 1 (illustrative; HDPE-TRAIN had none at 02:28) */
  openStop?: boolean;
}

const kpi = (metric: string, value: string | null, extra: Record<string, unknown> = {}) => ({
  metric, numerator: value, denominator: null, value, unit: 's', quality: value === null ? 'unavailable' : 'ok', reason: null, rows: 1, missing: 0, ...extra,
});

const ALL_CLASSES = [
  kpi('downtime_total', '663446.292'), kpi('downtime_in_schedule', '663446.292'), kpi('downtime_planned', '103800'), kpi('downtime_unplanned', '320400'),
  kpi('downtime_external', '53940'), kpi('downtime_equivalent', '0'), kpi('microstop_time', '0'), kpi('unknown_time', '187200'),
  kpi('downtime_maintenance_overrun', '0'), kpi('coded_downtime_ratio', '0.895'), kpi('stop_count', '2223'), kpi('carry_in_count', '22'),
  kpi('mean_stop_duration', '300'), kpi('scheduled_availability', '0.936'), kpi('onstream_factor', '0.936'), kpi('controllable_availability', '0.938'),
];

/** With "Planned" chosen only Total downtime, Stops and Planned have a value (illustrative 214 stops). */
const PLANNED_ONLY = ALL_CLASSES.map((view) => {
  if (view.metric === 'downtime_total' || view.metric === 'downtime_planned') return { ...view, value: '103800' };
  if (view.metric === 'stop_count') return { ...view, value: '214' };
  return { ...view, value: null, quality: 'unavailable', reason: 'not_by_schedule_class' };
});

const days = (first: string, count: number) => Array.from({ length: count }, (_, i) => ({ localDate: addCalendarDays(first, i), from: FROM, to: TO }));

const CALENDAR = {
  basis: 'calendar', label: 'Calendar basis — no plan or calendar for these units/days', timezone: 'Asia/Tehran', operationalDayStart: '06:00:00', omitted: null,
  units: [
    { unitId: 'u2', unitName: 'EXT-Line2', policy: 'stored', days: days('2026-10-13', 30), kpis: [] },
    { unitId: 'u1', unitName: 'HDPE Extruder 1', policy: 'stored', days: [...days('2026-10-13', 4), ...days('2026-11-06', 6)], kpis: [] },
  ],
  total: [
    kpi('calendar_availability', '1', { unit: 'ratio', basis: 'calendar' }), kpi('downtime_total', '5700', { basis: 'calendar' }),
    kpi('downtime_unplanned', '0', { basis: 'calendar' }), kpi('stop_count', '1', { unit: 'count', basis: 'calendar' }),
    kpi('mtbf', null, { reason: 'no_failures', basis: 'calendar' }),
  ],
};

/** Stop time per production day and class (the first days of the sample's trend). */
const TREND: Readonly<Record<string, ReadonlyArray<[string, string]>>> = {
  planned: [['2026-10-18', '3600']],
  unplanned: [['2026-10-17', '5400'], ['2026-10-18', '6720']],
  external: [['2026-10-18', '1320']],
  unknown: [['2026-10-18', '1800']],
};

function viewOf(token: string, empty: boolean) {
  const [groupBy, metric, scheduleClass = null] = token.split(':');
  const rows = empty || !scheduleClass ? [] : TREND[scheduleClass] ?? [];
  const groups = rows.map(([key, value]) => ({ key, label: null, value: metric === 'frequency' ? '3' : value, share: null, cumulativeShare: null, periods: 1 }));
  return { view: token, groupBy, metric, unit: metric === 'frequency' ? 'count' : 's', scheduleClass, groups, total: '0' };
}

/** The `GET /reports/downtime-bundle` envelope for a request URL. */
export function bundleBody(url: URL, state: WorldState) {
  const planned = url.searchParams.get('scheduleClass') === 'planned';
  const empty = state.empty;
  return {
    data: {
      includeMicroStops: false, scheduleClass: planned ? 'planned' : null, calculationRunIds: empty ? [] : RUNS,
      summary: empty ? [] : planned ? PLANNED_ONLY : ALL_CLASSES,
      views: url.searchParams.getAll('views').map((token) => viewOf(token, empty)),
      dataCoverage: { periodsWithStateData: 3, scheduledSeconds: '2592000', knownSeconds: '129600', unknownSeconds: '2462400', ratio: '0.05', periodsWithoutPlan: 40 },
      calendarBasis: planned ? { ...CALENDAR, omitted: 'schedule_class', units: [], total: [] } : CALENDAR,
    },
    calculationRunId: null, policyVersion: 'oee_policy@2', scope: { tenantId: 'tenant-a' }, asOf: '2026-11-11T22:58:00.000Z',
    coverage: { from: FROM, to: TO, ratio: empty ? 0 : 0.98 }, dataQuality: { missingCount: empty ? 40 : 1, provisionalCount: 0 },
    isProvisional: state.provisional,
  };
}

const OPEN_STOP = {
  id: 'e-open', unitId: 'u1', assetId: null, startTime: '2026-11-11T21:38:00.000Z', endTime: null, isOpen: true, durationSeconds: null,
  elapsedSeconds: 4800, asOf: '2026-11-11T22:58:00.000Z', sourceKind: 'source', source: 'MQTT', reasonCodeId: null, rowVersion: 1, accountingState: 'draft',
  classification: { physicalType: 'downtime', scheduleClass: 'unplanned' }, states: { physical: 'open', coding: 'uncoded', rca: 'none' },
};

/** Lists the band and the page read: the default site (production day from 06:00), one product, and the open stop when asked. */
export function listBody(url: URL, state?: Pick<WorldState, 'openStop'>) {
  const page = (items: unknown[]) => ({ items, nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
  if (url.pathname.endsWith('/production-events') && url.searchParams.get('isOpen') === 'true') return page(state?.openStop ? [OPEN_STOP] : []);
  if (url.pathname.endsWith('/sites')) return page([{ id: 's1', name: 'HDPE plant', code: 'HDPE', isDefault: true, operationalDayStart: '06:00:00', timezone: 'Asia/Tehran' }]);
  // the server plant clock (06:00 Tehran day start) and its production-day ranges (Task 1.8b)
  const clock = plantClockReply(url);
  if (clock) return clock;
  if (url.pathname.endsWith('/products')) return page([{ id: 'p1', code: 'HD1', name: 'Film grade' }]);
  return page([]);
}
