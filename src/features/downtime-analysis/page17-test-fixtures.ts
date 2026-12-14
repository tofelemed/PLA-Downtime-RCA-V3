/**
 * Page 17 test world: HDPE-TRAIN's reliability of the Phase 0 baseline (production days 11 Oct – 10 Nov 2026, drafts
 * included): HDPE Extruder 1 MTBF 22 h 30 min over one failure, mean active repair time (MTTR) 30 min, mean time to
 * restore production 1 h; state data over 5 % of the window and 40 periods without an approved plan. The coverage clause,
 * runs, policy and as-of are illustrative, as in the sample, and so is the zero-failure row. Times are UTC; the plant is
 * Asia/Tehran (+03:30), so as of 10 Nov 12:53.
 */
import { plantClockReply } from '@/test/plant-clock-view';

export const FROM = '2026-10-11T02:30:00.000Z';
export const TO = '2026-11-11T02:30:00.000Z';
export const WINDOW = `from=${FROM}&to=${TO}&window=Chosen%20dates&units=u1`;
const RUNS = Array.from({ length: 42 }, (_, i) => `run-${i + 1}`);

/** The server's sentences (`v2/reports/reliability-report.ts`), as sent today. */
export const FAILURE_DEFINITION = 'A failure is a failure work order, or an unplanned stop with a failure code that lasts at least the micro-stop threshold';
export const MTTR_NOTE = 'MTTR needs active-repair evidence from work orders; until then see the mean time to restore production';

export interface ReliabilityWorld {
  provisional: boolean;
  /** HDPE Extruder 1 had no failure in the window */
  noFailure: boolean;
  /** share of the window's periods calculated; 0 = nothing calculated */
  ratio: number;
  /** the response holds no unit row */
  noRows: boolean;
  /** every period calculated, state data over the whole window and a plan for every period */
  complete: boolean;
  /** the reliability read fails */
  fails: boolean;
  /** a second unit, EXT-Line2 (no failure), so the page shows the table */
  twoUnits: boolean;
  /** the server sends per-asset rows: Main motor (one failure) and Gearbox (none), both on HDPE Extruder 1 */
  assets: boolean;
}

export const DEFAULT_WORLD: ReliabilityWorld = { provisional: true, noFailure: false, ratio: 0.98, noRows: false, complete: false, fails: false, twoUnits: false, assets: false };

const kpi = (metric: string, value: string | null, reason: string | null = null) => ({
  metric, numerator: value, denominator: null, value, unit: 's', quality: value === null ? 'unavailable' : 'ok', reason, rows: 1, missing: 0,
});

function unitRow(world: Pick<ReliabilityWorld, 'noFailure'>, unitId = 'u1') {
  const base = { unitId, assetId: null, label: null, exposureSeconds: '81000' };
  if (world.noFailure) {
    return {
      ...base, failures: '0', mtbf: kpi('mtbf', null, 'no_failures'), mttr: kpi('mttr', null, 'repair_evidence_missing'),
      meanDowntimeToRestore: kpi('mean_downtime_to_restore', null, 'no_restored_failures'),
    };
  }
  return { ...base, failures: '1', mtbf: kpi('mtbf', '81000'), mttr: kpi('mttr', '1800'), meanDowntimeToRestore: kpi('mean_downtime_to_restore', '3600') };
}

/** The per-asset rows (owner 14 Dec 2026, "By asset"): the unit's exposure, the asset's own failures. */
function assetRows(world: ReliabilityWorld) {
  if (!world.assets) return [];
  return [
    { ...unitRow({ noFailure: false }), assetId: 'a-motor', label: 'Main motor' },
    { ...unitRow({ noFailure: true }), assetId: 'a-gear', label: 'Gearbox' },
  ];
}

function dataCoverage(world: ReliabilityWorld) {
  if (world.complete) return { periodsWithStateData: 30, scheduledSeconds: '2592000', knownSeconds: '2592000', unknownSeconds: '0', ratio: '1', periodsWithoutPlan: 0 };
  return { periodsWithStateData: 3, scheduledSeconds: '1620000', knownSeconds: '81000', unknownSeconds: '1539000', ratio: '0.05', periodsWithoutPlan: 40 };
}

function reliabilityBody(world: ReliabilityWorld) {
  const ratio = world.complete ? 1 : world.ratio;
  return {
    data: { units: world.noRows ? [] : [unitRow(world), ...(world.twoUnits ? [unitRow({ noFailure: true }, 'u2')] : [])], assets: assetRows(world), failureDefinition: FAILURE_DEFINITION, dataCoverage: dataCoverage(world), calculationRunIds: RUNS },
    calculationRunId: null, policyVersion: 'oee_policy@2', scope: { tenantId: 'tenant-a' }, asOf: '2026-11-10T09:23:00.000Z',
    coverage: { from: FROM, to: TO, ratio }, dataQuality: { missingCount: world.complete ? 0 : 1, provisionalCount: 0, notes: [MTTR_NOTE] },
    isProvisional: world.provisional,
  };
}

const page = (items: unknown[]) => ({ items, nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });

/** Every response the page reads, by path: the reliability report, the plant, and empty lists for the rest. */
export function responseOf(url: URL, world: ReliabilityWorld): { status: number; body: unknown } {
  if (url.pathname.endsWith('/reports/reliability')) {
    return world.fails ? { status: 500, body: { code: 'INTERNAL', message: 'Request failed' } } : { status: 200, body: reliabilityBody(world) };
  }
  if (url.pathname.endsWith('/sites')) return { status: 200, body: page([{ id: 's1', name: 'HDPE plant', code: 'HDPE', isDefault: true, operationalDayStart: '06:00:00', timezone: 'Asia/Tehran' }]) };
  const clock = plantClockReply(url);
  if (clock) return { status: 200, body: clock };
  return { status: 200, body: page([]) };
}
