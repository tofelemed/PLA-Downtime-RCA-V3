import { bundleBody, listBody, RUNS } from './page13-test-fixtures';

/**
 * Page 16 test world: page 13's HDPE-TRAIN bundle (Last 30 days ending 12 Nov 02:30 UTC = production days 13 Oct –
 * 11 Nov 2026, Include drafts) with the crew rows of the sample (illustrative, crew names from the HDPE-TRAIN seed) and
 * the earlier window's read: no calculation run (HDPE-TRAIN's calendar and plan start on 17 Oct) or a filled, approved one.
 */
export const NOW = '2026-11-12T02:30:00.000Z';
export const THIS_FROM = '2026-10-13T02:30:00.000Z';
export const PREVIOUS_FROM = '2026-09-13T02:30:00.000Z';
export const SEARCH = 'window=30d&units=u1';

export interface TrendsWorld {
  provisional: boolean;
  /** nothing calculated in the window (coverage 0) */
  empty: boolean;
  /** every period calculated, none holds a stop */
  noStops: boolean;
  /** the earlier window's read: no calculation run, or every period calculated and approved */
  previous: 'none' | 'approved';
  /** P4 4.10a: 4 Nov was accounted as one daily total (the server lists it for the crew and shift views) */
  dayAccounted?: boolean;
}

export const DEFAULT_WORLD: TrendsWorld = { provisional: true, empty: false, noStops: false, previous: 'none', dayAccounted: false };

const DAY_4NOV = { unitId: 'u1', localDate: '2026-11-04', periodId: 'd1', planId: 'p1' };

const CREWS = [
  { key: 'c1', label: 'Crew A', seconds: '237600', stops: '802', share: '0.358', periods: 13 },
  { key: 'c3', label: 'Crew C', seconds: '219600', stops: '727', share: '0.331', periods: 13 },
  { key: 'c9', label: null, seconds: '205200', stops: '688', share: '0.309', periods: 12 },
  { key: null, label: null, seconds: '1080', stops: '6', share: '0.002', periods: 1 },
];

function crewView(token: string, world: TrendsWorld) {
  const [groupBy, metric, scheduleClass = null] = token.split(':');
  const none = world.empty || world.noStops;
  const groups = none ? [] : CREWS.map((crew) => ({ key: crew.key, label: crew.label, value: metric === 'frequency' ? crew.stops : crew.seconds, share: crew.share, cumulativeShare: null, periods: crew.periods }));
  return { view: token, groupBy, metric, unit: metric === 'frequency' ? 'count' : 's', scheduleClass, groups, total: '0' };
}

/** The chosen window's bundle: page 13's, with the crew rows, or calculated without stops. */
function thisWindow(url: URL, world: TrendsWorld) {
  const body = bundleBody(url, world);
  const views = body.data.views.map((view) => (view.groupBy === 'crew' ? crewView(view.view, world) : world.noStops ? { ...view, groups: [] } : view));
  const data = { ...body.data, views, dayAccounted: world.dayAccounted ? [DAY_4NOV] : [] };
  if (!world.noStops) return { ...body, data };
  return { ...body, coverage: { ...body.coverage, ratio: 1 }, dataQuality: { missingCount: 0, provisionalCount: 0 }, data };
}

/** The earlier window's read (same filters, the 30 days before). */
function previousWindow(url: URL, world: TrendsWorld) {
  const body = bundleBody(url, { provisional: false, empty: world.previous === 'none' });
  if (world.previous === 'none') return body;
  const dataCoverage = { periodsWithStateData: 30, scheduledSeconds: '2592000', knownSeconds: '2592000', unknownSeconds: '0', ratio: '1', periodsWithoutPlan: 0 };
  return {
    ...body,
    coverage: { from: PREVIOUS_FROM, to: THIS_FROM, ratio: 1 },
    dataQuality: { missingCount: 0, provisionalCount: 0 },
    data: { ...body.data, calculationRunIds: RUNS.slice(0, 30), dataCoverage },
  };
}

/** The response of any request the page makes. */
export function responseOf(url: URL, world: TrendsWorld) {
  if (!url.pathname.endsWith('/reports/downtime-bundle')) return listBody(url);
  return url.searchParams.get('from') === PREVIOUS_FROM ? previousWindow(url, world) : thisWindow(url, world);
}
