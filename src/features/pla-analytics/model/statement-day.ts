import type { LossStatementPage } from '@/api/v2/queries/loss-statement';
import type { LossStatementRowView, LossStatementView } from '@/api/v2/types/loss-statement';
import { recoveryLabel, statementRows } from '@/features/plan-dashboard/model/loss-accounting-statement';
import { CHOSEN_DATES, type AnalyticsScope } from './analytics-scope';
import { STATEMENT_PATH } from './statement-page';

/** The route of one production day's accounting (owner 13 Dec 2026: a day row opens its own page). */
export const STATEMENT_DAY_ROUTE = `${STATEMENT_PATH}/day/:date`;

const PLANT_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A production date as the URL carries it (`2026-10-29`); anything else opens no day. */
export const isPlantDate = (value: string | undefined): value is string => Boolean(value && PLANT_DATE.test(value));

/** The route of the window's periods, paged (owner 13 Dec 2026 round 2: "All days" opens it). */
export const STATEMENT_DAYS_ROUTE = `${STATEMENT_PATH}/days`;

/** `back=days`: the day page was opened from the Per day page, so its parent link returns there. */
const BACK_PARAM = 'back';

/**
 * Parameters that only concern one page (the period an event opened, the way back of a day page), not the scope: a
 * link to another page and the parent link leave them out.
 */
const PAGE_ONLY = ['focus', BACK_PARAM];

/** The statement's search without its own row parameters: the scope a day page keeps, and the way back. */
function scopeSearch(search: string): string {
  const params = new URLSearchParams(search);
  for (const name of PAGE_ONLY) params.delete(name);
  const text = params.toString();
  return text ? `?${text}` : '';
}

type LinkScope = Pick<AnalyticsScope, 'unitIds' | 'approvedOnly'>;

/** The scope's query on another statement page; units and revision written explicitly (they may come from the header). */
function scopedParams(search: string, scope: LinkScope): URLSearchParams {
  const params = new URLSearchParams(scopeSearch(search));
  if (scope.unitIds.length > 0) params.set('units', [...scope.unitIds].sort().join(','));
  if (scope.approvedOnly) params.set('approved', '1');
  else params.delete('approved');
  return params;
}

const withQuery = (path: string, params: URLSearchParams): string => {
  const text = params.toString();
  return `${path}${text ? `?${text}` : ''}`;
};

/**
 * The day page of `localDate` with the statement's scope (units, revision, window) in the query, so its parent link
 * returns to the same statement; `fromDays` marks a day opened from the Per day page (its parent link returns there).
 */
export function statementDayHref(localDate: string, search: string, scope: LinkScope, fromDays = false): string {
  const params = scopedParams(search, scope);
  if (fromDays) params.set(BACK_PARAM, 'days');
  return withQuery(`${STATEMENT_PATH}/day/${localDate}`, params);
}

/** The Per day page ("All days") with the statement's scope. */
export const statementDaysHref = (search: string, scope: LinkScope): string => withQuery(STATEMENT_DAYS_ROUTE, scopedParams(search, scope));

/** The statement the day page came from: the same search, on the statement path. */
export const statementParentHref = (search: string): string => `${STATEMENT_PATH}${scopeSearch(search)}`;

/** A day page's parent link: the Per day page when it was opened from there, else the statement (same scope). */
export function dayParentOf(search: string): { to: string; label: string } {
  if (new URLSearchParams(search).get(BACK_PARAM) === 'days') return { to: `${STATEMENT_DAYS_ROUTE}${scopeSearch(search)}`, label: 'Per day' };
  return { to: statementParentHref(search), label: 'Accounting statement' };
}

/** The scope narrowed to one production day's window (the plant clock's bounds), for the day's drills. */
export function dayScopeOf(scope: AnalyticsScope, bounds: { start: string; end: string }): AnalyticsScope {
  return { ...scope, from: bounds.start, to: bounds.end, windowLabel: CHOSEN_DATES };
}

type Key = keyof LossStatementView;

/** Every statement figure in the owner's order (pla-sme §3.5); optional ones drop out when zero everywhere. */
const ORDER: readonly Key[] = [
  'planned',
  'actual',
  'shortfall',
  'availability',
  'performance',
  'quality',
  'transitionWithinStandard',
  'transitionOverStandard',
  'idleNoDemand',
  'unaccountedClassified',
  'grossAttributed',
  'recovery',
  'netAccounted',
  'toleranceAdjustment',
  'unaccounted',
];

export interface PeriodMatrixRow {
  key: Key;
  label: string;
  /** the recovery offset: its figures read "−8" */
  negative: boolean;
  /** gross attributed and net accounted: bold totals */
  total: boolean;
}

/** The recovery's label: verified or not when every period agrees, else both words. */
function matrixRecoveryLabel(statements: readonly LossStatementView[]): string {
  const labels = new Set(statements.map(recoveryLabel));
  return labels.size === 1 ? [...labels][0] : 'Recovery (partly unverified)';
}

/**
 * The rows of the day's by-period statement: the owner's order, an optional row when any period shows it (the
 * statement's own rule, per period), labels and signs as on the statement. Presentation only, no figure is derived.
 */
export function periodMatrixRows(periods: readonly LossStatementRowView[]): PeriodMatrixRow[] {
  const statements = periods.flatMap((period) => (period.statement ? [period.statement] : []));
  const shown = new Map(statements.flatMap((statement) => statementRows(statement)).map((row) => [row.key, row]));
  return ORDER.flatMap((key) => {
    const row = shown.get(key);
    if (!row) return [];
    const label = key === 'recovery' ? matrixRecoveryLabel(statements) : row.label;
    return [{ key, label, negative: Boolean(row.negative), total: Boolean(row.total) }];
  });
}

/** Statement keys that open a new block of the statement: a rule above them (planned − actual, the losses' totals). */
export const RULED_KEYS: ReadonlySet<Key> = new Set(['shortfall', 'grossAttributed', 'netAccounted']);

/** The window mixes units of measure: no total, each period on its own. */
export const isMixedUnits = (first: LossStatementPage): boolean => first.dataQuality.notes?.includes('uom_mixed') ?? false;

/** Every period of the window reads Approved (the counts of the whole window, not the rows loaded so far). */
export function windowIsApproved(first: LossStatementPage): boolean {
  const { provisionalCount, missingCount } = first.dataQuality;
  return provisionalCount === 0 && missingCount === 0;
}

/** The unit the figures share, or null when they differ (each figure then carries its own). */
export function sharedUom(first: LossStatementPage, periods: readonly LossStatementRowView[]): string | null {
  if (isMixedUnits(first)) return null;
  return first.data.total?.uom ?? periods.find((period) => period.statement?.uom)?.statement?.uom ?? null;
}
