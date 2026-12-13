import type { LossStatementQuery } from '@/api/v2/queries/loss-statement';
import type { LossStatementRowView, LossStatementView } from '@/api/v2/types/loss-statement';
import type { AnalyticsScope } from './analytics-scope';
import { STATEMENT_COLUMNS, statementQuery } from './statement-page';

/** Production days the "Recent days" card shows (owner 13 Dec 2026, round 2). */
export const RECENT_DAY_COUNT = 2;

/**
 * How far back the tail request reaches from the window's end: four plant days hold every period of the two days
 * before today (the rows are in date order, oldest first, so a long window's newest days are not on its first page).
 */
const TAIL_MS = 96 * 3_600_000;

/** The server's largest page: every period of the tail in one answer. */
const TAIL_LIMIT = 200;

/** The statement request of the window's last four plant days (or the whole window when it is shorter). */
export function recentTailQuery(scope: AnalyticsScope): LossStatementQuery {
  const start = Math.max(Date.parse(scope.from), Date.parse(scope.to) - TAIL_MS);
  return { ...statementQuery(scope), from: new Date(start).toISOString(), limit: TAIL_LIMIT };
}

/**
 * The production days to show, newest first: the latest days before today (the plant's production day, from the
 * server), topped up with today when the window holds fewer earlier days.
 */
function recentDates(rows: readonly LossStatementRowView[], today: string | null, count: number): string[] {
  const dates = [...new Set(rows.map((row) => row.localDate))].sort();
  const earlier = today ? dates.filter((date) => date < today) : dates;
  const chosen = earlier.slice(-count);
  if (today && chosen.length < count && dates.includes(today)) chosen.push(today);
  return chosen.reverse();
}

/** The rows of the latest production days, newest day first, each day's periods in the server's order. */
export function recentDayRows(rows: readonly LossStatementRowView[], today: string | null, count = RECENT_DAY_COUNT): LossStatementRowView[] {
  return recentDates(rows, today, count).flatMap((date) => rows.filter((row) => row.localDate === date));
}

const RECENT_KEYS: ReadonlySet<keyof LossStatementView> = new Set(['planned', 'actual', 'shortfall', 'netAccounted', 'unaccounted']);

/** The compact card's figures: the KPI row's five, in statement order (unaccounted always shown). */
export const RECENT_COLUMNS = STATEMENT_COLUMNS.filter((column) => RECENT_KEYS.has(column.key));
