/**
 * Page 15 test world: HDPE-TRAIN's reason ranking of the Phase 0 baseline (production days 11 Oct – 10 Nov 2026, drafts
 * included), with the server's "CODE Name" labels; the sub-reasons of MECHANICAL, the stop counts, a computed plant's
 * lost production and the assets are illustrative, as in the sample. Times are UTC; the plant is Asia/Tehran (+03:30).
 */
import { plantClockReply } from '@/test/plant-clock-view';

export const FROM = '2026-10-11T02:30:00.000Z';
export const TO = '2026-11-10T02:30:00.000Z';
export const WINDOW = `from=${FROM}&to=${TO}&window=Chosen%20dates&units=u1`;
const RUNS = Array.from({ length: 42 }, (_, i) => `run-${i + 1}`);

export interface CausesWorld {
  provisional: boolean;
  /** no period of the window is calculated (coverage 0) */
  nothingCalculated: boolean;
  /** every period is calculated and holds nothing */
  noGroups: boolean;
  /** groups the loss tree's 20-row limit leaves out */
  truncated: number;
}

export const DEFAULT_WORLD: CausesWorld = { provisional: true, nothingCalculated: false, noGroups: false, truncated: 2 };

const code = (id: string, codeText: string, name: string, parentId: string | null = null) => ({
  id, library: 'downtime', code: codeText, name, description: null, parentId, path: parentId ? `${parentId}/${id}` : id, level: parentId ? 2 : 1,
  version: 1, rowVersion: 1, effectiveFrom: null, effectiveTo: null, active: true,
});

/** The reason library as `useEventHubEnv` holds it (MECHANICAL has one child, MECH-GEARBOX). */
export const CODES = [
  code('speed', 'SPEED-LOSS', 'Reduced extrusion rate'), code('mech', 'MECHANICAL', 'Mechanical'), code('gear', 'MECH-GEARBOX', 'Gearbox failure', 'mech'),
  code('grade', 'GRADE-CHANGE', 'Grade change'), code('quality', 'QUALITY-DOWNGRADE', 'Quality downgrade'), code('feed', 'FEED-STARVED', 'No upstream feed'),
  code('elec', 'ELEC-TRIP', 'Electrical trip'),
];

type ReasonRow = readonly [key: string | null, label: string | null, seconds: number, stops: number, share: string, cumulative: string];

const LEVEL_1: readonly ReasonRow[] = [
  ['speed', 'SPEED-LOSS Reduced extrusion rate', 190800, 812, '0.286', '0.286'],
  ['mech', 'MECHANICAL Mechanical', 142800, 341, '0.215', '0.501'],
  ['grade', 'GRADE-CHANGE Grade change', 103800, 152, '0.156', '0.658'],
  [null, null, 69600, 498, '0.105', '0.763'],
  ['quality', 'QUALITY-DOWNGRADE Quality downgrade', 67620, 121, '0.102', '0.865'],
  ['feed', 'FEED-STARVED No upstream feed', 53940, 236, '0.081', '0.946'],
  ['elec', 'ELEC-TRIP Electrical trip', 35820, 63, '0.054', '1'],
];

const MECHANICAL: readonly ReasonRow[] = [
  ['gear', 'MECH-GEARBOX Gearbox failure', 97800, 205, '0.685', '0.685'],
  ['mech', 'MECHANICAL Mechanical', 45000, 136, '0.315', '1'],
];

function envelope(data: unknown, world: CausesWorld) {
  return {
    data, calculationRunId: null, policyVersion: 'oee_policy@2', scope: { tenantId: 'tenant-a' }, asOf: '2026-11-10T20:10:00.000Z',
    coverage: { from: FROM, to: TO, ratio: world.nothingCalculated ? 0 : 0.98 }, dataQuality: { missingCount: world.nothingCalculated ? 40 : 1, provisionalCount: 0 },
    isProvisional: world.provisional,
  };
}

const empty = (world: CausesWorld) => world.nothingCalculated || world.noGroups;

function downtimeReport(url: URL, world: CausesWorld) {
  const count = url.searchParams.get('metric') === 'frequency';
  const rows = empty(world) ? [] : url.searchParams.get('parentReasonId') === 'mech' ? MECHANICAL : LEVEL_1;
  const groups = rows.map(([key, label, seconds, stops, share, cumulativeShare]) => ({ key, label, value: String(count ? stops : seconds), share, cumulativeShare, periods: 30 }));
  return {
    groupBy: url.searchParams.get('groupBy'), metric: count ? 'frequency' : 'duration', unit: count ? 'count' : 's', scheduleClass: null, includeMicroStops: false,
    parentReasonId: url.searchParams.get('parentReasonId'), groups, total: '663380', summary: [], calculationRunIds: RUNS,
  };
}

type LossRow = readonly [key: string | null, label: string | null, tonnes: number, share: string, cumulative: string, lines: number, eventLines: number];

const LOSSES: readonly LossRow[] = [
  ['r1', 'MECH-GEARBOX Gearbox failure', 68, '0.412', '0.412', 3, 3],
  ['r2', 'FEED-STARVED No upstream feed', 39, '0.236', '0.648', 3, 3],
  [null, null, 24.5, '0.148', '0.797', 4, 4],
  ['r4', 'SPEED-LOSS Reduced extrusion rate', 4, '0.024', '1', 1, 0],
];

function lossTree(url: URL, world: CausesWorld) {
  const value = url.searchParams.get('metric') === 'value';
  const unit = value ? 'USD' : 't';
  const amount = (tonnes: number) => (value ? (tonnes * 900).toFixed(2) : tonnes.toFixed(2));
  const groups = (empty(world) ? [] : LOSSES).map(([key, label, tonnes, share, cumulativeShare, lines, eventLines]) => ({
    key, label, unit, amount: amount(tonnes), share, cumulativeShare, lines, eventLines, status: 'valued', fxProvisional: false, reasons: [],
  }));
  return {
    groupBy: 'reason', metric: value ? 'economic_impact' : 'qty', view: value ? 'economic_impact' : null, defaultView: value, valuationStatus: 'approved',
    approvedPeriods: 20, periods: 30, ledger: 'plan', basis: 'plan', groups, truncated: empty(world) ? 0 : world.truncated, calculationRunIds: RUNS,
    totals: groups.length === 0 ? [] : [{ unit, amount: amount(167.1), lines: 16, groups: 4 + world.truncated, status: 'valued', fxProvisional: false, reasons: [] }],
  };
}

type AssetRow = readonly [key: string | null, label: string | null, seconds: number, stops: number, share: string];

const ASSETS: readonly AssetRow[] = [
  [null, null, 500940, 1712, '0.754'],
  ['p1', 'Gear pump', 76200, 248, '0.115'],
  ['p2', 'Pelletizer', 51000, 171, '0.077'],
];

function bundle(url: URL, world: CausesWorld) {
  const views = url.searchParams.getAll('views').map((token) => {
    const [groupBy, metric, scheduleClass = null] = token.split(':');
    const count = metric === 'frequency';
    const groups = (empty(world) ? [] : ASSETS).map(([key, label, seconds, stops, share]) => ({ key, label, value: String(count ? stops : seconds), share, cumulativeShare: null, periods: 30 }));
    return { view: token, groupBy, metric, unit: count ? 'count' : 's', scheduleClass, groups, total: '0' };
  });
  return { includeMicroStops: false, scheduleClass: null, summary: [], views, calculationRunIds: RUNS };
}

/** An uncoded stop of the "Not coded" list (illustrative). */
const STOPS = [
  {
    id: 's-1', unitId: 'u1', assetId: null, startTime: '2026-11-09T18:45:00.000Z', endTime: '2026-11-09T19:27:00.000Z', isOpen: false, durationSeconds: 2520,
    elapsedSeconds: 2520, asOf: TO, sourceKind: 'source', source: 'MQTT', reasonCodeId: null, rowVersion: 1, accountingState: 'draft', accountingPeriod: null,
    incidentId: null, rcaId: null, classification: { physicalType: 'downtime', scheduleClass: 'unknown' }, states: { physical: 'closed', coding: 'uncoded', rca: 'none' },
  },
];

const page = (items: unknown[]) => ({ items, nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });

/** Every response the page reads, by path. */
export function responseOf(url: URL, world: CausesWorld): unknown {
  if (url.pathname.endsWith('/reports/downtime')) return envelope(downtimeReport(url, world), world);
  if (url.pathname.endsWith('/reports/loss-tree')) return envelope(lossTree(url, world), world);
  if (url.pathname.endsWith('/reports/downtime-bundle')) return envelope(bundle(url, world), world);
  if (url.pathname.endsWith('/production-events') && url.searchParams.get('isOpen') !== 'true') return page(STOPS);
  if (url.pathname.endsWith('/sites')) return page([{ id: 's1', name: 'HDPE plant', code: 'HDPE', isDefault: true, operationalDayStart: '06:00:00', timezone: 'Asia/Tehran' }]);
  // the server plant clock (06:00 Tehran day start) and its production-day ranges (Task 1.8b)
  const clock = plantClockReply(url);
  if (clock) return clock;
  return page([]);
}
