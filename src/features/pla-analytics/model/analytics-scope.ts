import type {
  ActualsQualityQuery,
  EventLossQuery,
  LossTreeQuery,
  ReconciliationStatusQuery,
  ReconciliationTrendQuery,
  ScopeWaterfallQuery,
} from '@/api/v2/queries/pla-analytics';
import type { DowntimeReportQuery, ExportRequest, OeeReportQuery, ReportQueryBase } from '@/api/v2/queries/reports';
import type { QueryOf } from '@/api/v2/schema-types';
import type { LedgerKind } from '@/api/v2/types/period-overview';
import type { LossTreeGroupBy, LossTreeMetricParam, TrendGroup } from '@/api/v2/types/pla-analytics';
import { HOUR_MS, rollingWindow, urlWindow } from '@/api/v2/queries/time-window';
import { DEFAULT_PRESET } from '@/features/downtime-analysis/model/downtime-filters';
import { relativeWindowOf } from '@/features/event-hub/model/relative-window';
import type { PlantDay } from '@/api/v2/types/plant-clock';
import { snapToProductionDays } from './window-range';

/** Five views (UI guidelines §2: at most 5 tabs); the former eight are sections inside them. */
export const PLA_TABS = ['waterfall', 'losses', 'trends', 'reconciliation', 'oee'] as const;
export type PlaTab = (typeof PLA_TABS)[number];

/** Links written before the regrouping (`?tab=loss-tree`, `quality`, …) open the view that now holds them. */
const LEGACY_TABS: Readonly<Record<string, PlaTab>> = {
  'loss-tree': 'losses',
  opportunities: 'losses',
  'repeat-causes': 'losses',
  quality: 'reconciliation',
};

export const LOSS_EVENT_TYPES = ['all', 'downtime', 'slowdown', 'quality_loss', 'production_loss'] as const;
export type LossEventType = (typeof LOSS_EVENT_TYPES)[number];
/** OEE component of the listed loss events (a waterfall bar or loss-tree row drills into it); `all` = no filter. */
export const LOSS_EVENT_OEE = ['all', 'availability', 'performance', 'quality'] as const;
export type LossEventOee = (typeof LOSS_EVENT_OEE)[number];

/** A preset window ending now, with minute-stable bounds (cache keys repeat within the minute). */
export const presetWindowOf = (hours: number, now: number = Date.now()) => rollingWindow(hours * HOUR_MS, now);

export const TREND_GROUPS: readonly TrendGroup[] = ['shift', 'day', 'week', 'month'];
export const LOSS_GROUPS: readonly LossTreeGroupBy[] = ['reason', 'impact', 'oee', 'kind', 'unit'];
/** SME V8: `value` opens on the valuation policy's default view (economic impact from policy version 3). */
export const LOSS_METRICS: readonly LossTreeMetricParam[] = ['qty', 'value', 'economic_impact', 'margin', 'standard_cost', 'operational_cost'];
export const VALUE_METRICS: readonly LossTreeMetricParam[] = ['value', 'economic_impact', 'margin', 'standard_cost', 'operational_cost'];
export type OeePolicy = 'operational' | 'reconciled';
/** The OEE policies a trend can show, in the band's order (never mixed on one chart). */
export const OEE_POLICIES: readonly OeePolicy[] = ['operational', 'reconciled'];

/**
 * Everything the PLA Analytics page is filtered by (plan 3.6 `AnalyticsScope`): units, the UTC window
 * (periods starting in it, grouped by the plant's operational date), ledger, approved-only and the
 * view choices. It lives in the URL, so a view can be shared and every widget reads the same scope (T24).
 */
export interface AnalyticsScope {
  unitIds: string[];
  /** F11 (5.8): only these products' lines on the loss tree and loss value (empty = every product; `productFilterOf`) */
  productIds?: string[];
  from: string;
  to: string;
  windowLabel: string;
  approvedOnly: boolean;
  ledger: LedgerKind;
  policy: OeePolicy;
  tab: PlaTab;
  trendBy: TrendGroup;
  lossGroupBy: LossTreeGroupBy;
  lossMetric: LossTreeMetricParam;
  valueMetric: LossTreeMetricParam;
  /** physical type of the loss events listed under Losses */
  eventType: LossEventType;
  /** OEE component of the loss events listed under Losses (server filter `oeeComponents`) */
  eventOee: LossEventOee;
}

const oneOf = <T extends string>(values: readonly T[], value: string | null, fallback: T): T =>
  value !== null && (values as readonly string[]).includes(value) ? (value as T) : fallback;

/** The label of a window picked by its dates (deep links without a rolling key read the same). */
export const CHOSEN_DATES = 'Chosen dates';
/** URL value of a window picked by its dates (QA Reports N1: the URL carries machine values, not label text). */
export const CHOSEN_DATES_KEY = 'dates';

/** `window=` of the URL: the rolling key (`7d`), `dates`, or — for a label of another page — the label itself. */
export function windowParamOf(windowLabel: string): string {
  if (windowLabel === CHOSEN_DATES) return CHOSEN_DATES_KEY;
  return relativeWindowOf(windowLabel)?.key ?? windowLabel;
}

/** The label of a URL `window=` value; links written before the keys carried the label text, read the same. */
function windowLabelOf(name: string | null): string {
  if (name === null || name === CHOSEN_DATES_KEY) return CHOSEN_DATES;
  return relativeWindowOf(name)?.label ?? name;
}

/** Page-level defaults: management reports show approved figures unless the user chooses otherwise (SME R12). */
export interface ScopeDefaults {
  approvedByDefault?: boolean;
  /**
   * Reports (DECISIONS 2026-10-19 "Production-day boundaries"): a rolling window covers whole production
   * days, the last `n` that ended by its end, so a report never starts or ends at the current clock time. The
   * days are the server plant clock's day windows (`range.days`, oldest first; Task 1.8b).
   */
  productionDays?: readonly PlantDay[];
  /**
   * The units a fresh arrival starts from (owner D16, answer 0.4): the header's unit, used only while the URL names
   * neither units nor a window. Once written to the URL the band is the authority, so "All units" stays all.
   */
  startUnitIds?: readonly string[];
  /** the server plant clock's zone: date-only `from` / `to` of a link start at 00:00 plant time (Task 1.8b) */
  timeZone?: string;
}

const DAY_HOURS = 24;

/** A rolling window as whole production days (Reports), else unchanged. */
function snapped(range: { from: string; to: string }, hours: number, defaults: ScopeDefaults): { from: string; to: string } {
  const days = defaults.productionDays;
  if (!days) return range;
  return snapToProductionDays(range.to, Math.max(1, Math.round(hours / DAY_HOURS)), days) ?? range;
}

/** `approved=1` / `approved=0` in the URL, else the page default. */
function approvedOf(params: URLSearchParams, defaults: ScopeDefaults): boolean {
  const value = params.get('approved');
  if (value === '1') return true;
  if (value === '0') return false;
  return defaults.approvedByDefault ?? false;
}

/**
 * The window of the URL: explicit bounds, else a rolling key of the Downtime / Event Hub links
 * (`window=24h`, or its label) resolved at `now`, else the last 7 days ending `now`.
 */
function windowOf(params: URLSearchParams, now: number, defaults: ScopeDefaults): Pick<AnalyticsScope, 'from' | 'to' | 'windowLabel'> {
  const asked = urlWindow(params, defaults.timeZone);
  const name = params.get('window');
  const rolling = relativeWindowOf(name);
  if (asked) {
    const bounds = rolling ? snapped(asked, rolling.hours, defaults) : asked;
    return { ...bounds, windowLabel: windowLabelOf(name) };
  }
  const preset = rolling ?? DEFAULT_PRESET;
  return { ...snapped(presetWindowOf(preset.hours, now), preset.hours, defaults), windowLabel: preset.label };
}

/** The units of the URL; on a fresh arrival (no units, no window yet) the page's starting units. */
function unitsOf(params: URLSearchParams, defaults: ScopeDefaults): string[] {
  const asked = params.get('units');
  if (asked !== null) return asked.split(',').filter(Boolean).sort();
  const fresh = !params.get('from') || !params.get('to');
  return fresh && defaults.startUnitIds ? [...defaults.startUnitIds].sort() : [];
}

/** The products of the URL (`products=p1,p2`), sorted; none = every product. */
const productsOf = (params: URLSearchParams): string[] => (params.get('products') ?? '').split(',').filter(Boolean).sort();

/** Scope from the URL; a missing or broken window falls back to the last 7 days ending `now`. */
export function parseScope(params: URLSearchParams, now: number, defaults: ScopeDefaults = {}): AnalyticsScope {
  return {
    unitIds: unitsOf(params, defaults),
    productIds: productsOf(params),
    ...windowOf(params, now, defaults),
    approvedOnly: approvedOf(params, defaults),
    ledger: oneOf(['plan', 'capacity'] as const, params.get('ledger'), 'plan'),
    policy: oneOf(['operational', 'reconciled'] as const, params.get('policy'), 'operational'),
    tab: oneOf(PLA_TABS, LEGACY_TABS[params.get('tab') ?? ''] ?? params.get('tab'), 'waterfall'),
    trendBy: oneOf(TREND_GROUPS, params.get('trend'), 'day'),
    lossGroupBy: oneOf(LOSS_GROUPS, params.get('lossBy'), 'reason'),
    lossMetric: oneOf(LOSS_METRICS, params.get('metric'), 'qty'),
    valueMetric: oneOf(VALUE_METRICS, params.get('value'), 'value'),
    eventType: oneOf(LOSS_EVENT_TYPES, params.get('events'), 'all'),
    eventOee: oneOf(LOSS_EVENT_OEE, params.get('oee'), 'all'),
  };
}

const DEFAULTS: Partial<Record<keyof AnalyticsScope, string>> = {
  ledger: 'plan',
  policy: 'operational',
  tab: 'waterfall',
  trendBy: 'day',
  lossGroupBy: 'reason',
  lossMetric: 'qty',
  valueMetric: 'value',
  eventType: 'all',
  eventOee: 'all',
};
const PARAM: Partial<Record<keyof AnalyticsScope, string>> = {
  ledger: 'ledger',
  policy: 'policy',
  tab: 'tab',
  trendBy: 'trend',
  lossGroupBy: 'lossBy',
  lossMetric: 'metric',
  valueMetric: 'value',
  eventType: 'events',
  eventOee: 'oee',
};

/** Every URL parameter the scope owns; other parameters of the page (e.g. the Reports view) are kept. */
export const SCOPE_PARAMS: ReadonlySet<string> = new Set(['from', 'to', 'window', 'units', 'products', 'approved', ...Object.values(PARAM).filter((name): name is string => name !== undefined)]);

/** URL form of the scope (defaults left out, so equal scopes give equal URLs). */
export function scopeToParams(scope: AnalyticsScope, defaults: ScopeDefaults = {}): URLSearchParams {
  const params = new URLSearchParams({ from: scope.from, to: scope.to, window: windowParamOf(scope.windowLabel) });
  if (scope.unitIds.length > 0) params.set('units', [...scope.unitIds].sort().join(','));
  if (scope.productIds?.length) params.set('products', [...scope.productIds].sort().join(','));
  if (scope.approvedOnly !== (defaults.approvedByDefault ?? false)) params.set('approved', scope.approvedOnly ? '1' : '0');
  for (const [key, name] of Object.entries(PARAM) as Array<[keyof AnalyticsScope, string]>) {
    const value = String(scope[key]);
    if (value !== DEFAULTS[key]) params.set(name, value);
  }
  return params;
}

/** The window, units and run selection every widget of the page sends (T24: one snapshot). */
export function scopeBase(scope: AnalyticsScope): ReportQueryBase {
  const base: ReportQueryBase = { from: scope.from, to: scope.to };
  if (scope.unitIds.length > 0) base.unitIds = [...scope.unitIds].sort();
  if (scope.approvedOnly) base.approvedOnly = true;
  return base;
}

/**
 * The product filter of the line reports (loss tree, loss value; F11): only the chosen products' lines. Sent only when
 * some are chosen, like units; the other reports of the band take no product (their figures are not split by product).
 */
export function productFilterOf(scope: AnalyticsScope): { productIds?: string[] } {
  return scope.productIds?.length ? { productIds: [...scope.productIds].sort() } : {};
}

export const waterfallQuery = (scope: AnalyticsScope, ledger = scope.ledger): ScopeWaterfallQuery => ({ ...scopeBase(scope), ledger });

export function lossTreeQuery(scope: AnalyticsScope, options: { metric?: LossTreeMetricParam; groupBy?: LossTreeGroupBy; limit?: number } = {}): LossTreeQuery {
  const query: LossTreeQuery = {
    ...scopeBase(scope),
    ...productFilterOf(scope),
    groupBy: options.groupBy ?? scope.lossGroupBy,
    metric: options.metric ?? scope.lossMetric,
    ledger: scope.ledger,
  };
  if (options.limit) query.limit = options.limit;
  return query;
}

/** The attributed loss of each event of the scope: the same loss lines as the tree, grouped by cause event (QA PLA M2). */
export const eventLossQuery = (scope: AnalyticsScope): EventLossQuery => ({ ...scopeBase(scope), ...productFilterOf(scope), groupBy: 'event', metric: 'qty', ledger: 'plan' });

export const trendQuery = (scope: AnalyticsScope): ReconciliationTrendQuery => ({ ...scopeBase(scope), groupBy: scope.trendBy });
export const statusQuery = (scope: AnalyticsScope): ReconciliationStatusQuery => scopeBase(scope);
export const qualityQuery = (scope: AnalyticsScope): ActualsQualityQuery => scopeBase(scope);

export function oeeQuery(scope: AnalyticsScope, groupBy: NonNullable<OeeReportQuery['groupBy']>, policy: OeePolicy = scope.policy): OeeReportQuery & ReportQueryBase {
  return { ...scopeBase(scope), groupBy, policy };
}

/** Loss value per unit, contribution margin of the scope's ledger (2.6 report). */
export function lossValueQuery(scope: AnalyticsScope): QueryOf<'/api/v2/reports/loss-value', 'get'> & ReportQueryBase {
  return { ...scopeBase(scope), ...productFilterOf(scope), groupBy: 'unit', metric: 'margin', ledger: scope.ledger };
}

/** VA-04: the economic view of the scope by component (server breakdown; nothing summed in the browser). */
export function lossValueComponentsQuery(scope: AnalyticsScope): QueryOf<'/api/v2/reports/loss-value', 'get'> & ReportQueryBase {
  return { ...scopeBase(scope), ...productFilterOf(scope), groupBy: 'component', metric: 'economic_impact', ledger: scope.ledger };
}

/** Repeat causes: stop occurrences per reason or asset, with the number of periods each recurs in. */
export function repeatQuery(scope: AnalyticsScope, groupBy: 'reason' | 'asset'): DowntimeReportQuery & ReportQueryBase {
  return { ...scopeBase(scope), groupBy, metric: 'frequency' };
}

/**
 * The export of the shown scope (2.9): the same window and units, approved content only (`published`).
 * Null while the page shows provisional figures — an export never contains drafts.
 */
export function exportRequestOf(scope: AnalyticsScope, reportType: ExportRequest['reportType'], isProvisional: boolean): ExportRequest | null {
  if (!scope.approvedOnly || isProvisional) return null;
  const request: ExportRequest = { reportType, format: 'csv', revisionSelector: 'published', from: scope.from, to: scope.to };
  if (scope.unitIds.length > 0) request.unitIds = [...scope.unitIds].sort();
  return request;
}

/**
 * Why the export of the shown scope is not offered, in words (QA Reports: "Approved figures only." was too
 * terse): the toggle to choose first, or the periods still waiting for approval; null when it can start.
 */
export function exportBlockedReason(scope: AnalyticsScope, isProvisional: boolean, approvedToggle: string): string | null {
  if (!scope.approvedOnly) return `Exports contain approved figures only: choose “${approvedToggle}” first.`;
  if (isProvisional) return 'Some periods of these dates are not approved yet: choose dates whose periods are all approved, or export after their approval.';
  return null;
}

const LOSS_PHYSICAL_TYPES = ['downtime', 'slowdown', 'quality_loss', 'production_loss'] as const;

/**
 * The loss events of the scope (Losses → Events): stops, slowdowns and quality losses overlapping the
 * window on the scope's units, newest first, never superseded or retracted rows — a server keyset list.
 */
export function lossEventsQuery(scope: AnalyticsScope): QueryOf<'/api/v2/production-events', 'get'> {
  const query: QueryOf<'/api/v2/production-events', 'get'> = {
    from: scope.from,
    to: scope.to,
    sort: '-startTime',
    physicalTypes: scope.eventType === 'all' ? [...LOSS_PHYSICAL_TYPES] : [scope.eventType],
    physicalStates: ['open', 'closed'],
  };
  if (scope.unitIds.length > 0) query.unitIds = [...scope.unitIds].sort();
  if (scope.eventOee !== 'all') query.oeeComponents = [scope.eventOee];
  return query;
}
