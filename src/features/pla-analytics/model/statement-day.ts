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

/** Parameters of the statement page that only concern its own rows (the period an event opened), not the scope. */
const PAGE_ONLY = ['focus'];

/** The statement's search without its own row parameters: the scope a day page keeps, and the way back. */
function scopeSearch(search: string): string {
  const params = new URLSearchParams(search);
  for (const name of PAGE_ONLY) params.delete(name);
  const text = params.toString();
  return text ? `?${text}` : '';
}

/**
 * The day page of `localDate` with the statement's scope (units, revision, window) in the query, so its parent link
 * returns to the same statement. The units and the revision are written explicitly: they may come from the header.
 */
export function statementDayHref(localDate: string, search: string, scope: Pick<AnalyticsScope, 'unitIds' | 'approvedOnly'>): string {
  const params = new URLSearchParams(scopeSearch(search));
  if (scope.unitIds.length > 0) params.set('units', [...scope.unitIds].sort().join(','));
  if (scope.approvedOnly) params.set('approved', '1');
  else params.delete('approved');
  const text = params.toString();
  return `${STATEMENT_PATH}/day/${localDate}${text ? `?${text}` : ''}`;
}

/** The statement the day page came from: the same search, on the statement path. */
export const statementParentHref = (search: string): string => `${STATEMENT_PATH}${scopeSearch(search)}`;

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

/** The unit the figures share, or null when they differ (each figure then carries its own). */
export function sharedUom(first: LossStatementPage, periods: readonly LossStatementRowView[]): string | null {
  if (isMixedUnits(first)) return null;
  return first.data.total?.uom ?? periods.find((period) => period.statement?.uom)?.statement?.uom ?? null;
}
