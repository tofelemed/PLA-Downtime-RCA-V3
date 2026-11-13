import { DAY_MS, rollingWindow } from '@/api/v2/queries/time-window';
import type { RcaPortfolioCauseKind, RcaPortfolioQuery, RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import type { DateDisplayOptions } from '@/lib/dates';
import { plantDaysText } from '../reliability/window-text';

/** Windows of the portfolio (days back from now); the server counts a case by its opening. */
export const WINDOW_DAYS = [30, 90, 180, 365] as const;
export type WindowDays = (typeof WINDOW_DAYS)[number];
const DEFAULT_WINDOW: WindowDays = 90;

export const PORTFOLIO_KIND_LABELS: Readonly<Record<RcaPortfolioCauseKind, string>> = {
  root: 'Root causes',
  direct: 'Direct causes',
  contributing: 'Contributing causes',
};

export const WINDOW_LABELS: Readonly<Record<WindowDays, string>> = {
  30: 'Last 30 days',
  90: 'Last 90 days',
  180: 'Last 180 days',
  365: 'Last 365 days',
};

/** Choices of the portfolio page (item 2.1), kept in the URL; every figure is the server's. */
export interface PortfolioFilters {
  days: WindowDays;
  causeKind: RcaPortfolioCauseKind;
  /** '' = every unit of your scope */
  unitId: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isKind = (value: string | null): value is RcaPortfolioCauseKind => value === 'root' || value === 'direct' || value === 'contributing';

const daysOf = (value: string | null): WindowDays => WINDOW_DAYS.find((days) => String(days) === value) ?? DEFAULT_WINDOW;

export function portfolioFiltersFromParams(params: URLSearchParams): PortfolioFilters {
  const kind = params.get('causeKind');
  const unitId = params.get('unitId') ?? '';
  return {
    days: daysOf(params.get('days')),
    causeKind: isKind(kind) ? kind : 'root',
    unitId: UUID.test(unitId) ? unitId : '',
  };
}

/** Only the choices that differ from the defaults, so the plain portfolio keeps a clean URL. */
export function paramsFromPortfolioFilters(filters: PortfolioFilters): Record<string, string> {
  const params: Record<string, string> = {};
  if (filters.days !== DEFAULT_WINDOW) params.days = String(filters.days);
  if (filters.causeKind !== 'root') params.causeKind = filters.causeKind;
  if (filters.unitId) params.unitId = filters.unitId;
  return params;
}

/** The server query: a rolling window ending now (minute-stable), money in the display currency (USD default). */
export function portfolioQuery(filters: PortfolioFilters, currency: string, nowMs?: number): RcaPortfolioQuery {
  return {
    ...rollingWindow(filters.days * DAY_MS, nowMs),
    causeKind: filters.causeKind,
    currency: currency === 'IRR' ? 'IRR' : 'USD',
    ...(filters.unitId ? { unitIds: [filters.unitId] } : {}),
  };
}

/** The investigations behind a cause code (the RCA list filtered on the server); null for the Uncoded row. */
export function portfolioCasesHref(causeCodeId: string | null): string | null {
  return causeCodeId ? `/rca?${new URLSearchParams({ causeCodeId }).toString()}` : null;
}

/** One investigation; `tab` opens its actions or its links (loss lines and events). */
export function caseHref(caseId: string, tab?: 'actions' | 'links'): string {
  return tab ? `/rca/${encodeURIComponent(caseId)}/${tab}` : `/rca/${encodeURIComponent(caseId)}`;
}

/** The no-code row by the band's kind, "No root-cause code" (page 23 ruling 23.5): it says what is missing. */
export function noCodeLabel(kind: RcaPortfolioCauseKind): string {
  return `No ${kind}-cause code`;
}

/** A code's investigations of one status (Ask 23-1): the RCA list's cause-code and status filters, the status as sent. */
export function statusCasesHref(causeCodeId: string, status: string): string {
  return `/rca?${new URLSearchParams({ causeCodeId, status }).toString()}`;
}

/** The band's phone summary in its options' words: "All units · Last 90 days · Root causes" (ruling 23.1). */
export function bandSummary(filters: Pick<PortfolioFilters, 'days' | 'causeKind'>, unitText: string): string {
  return `${unitText} · ${WINDOW_LABELS[filters.days]} · ${PORTFOLIO_KIND_LABELS[filters.causeKind]}`;
}

/** The window in force, "Investigations opened 15 Aug – 13 Nov 2026" (ruling 23.12), from the report's own window. */
export function openedWindowText(window: { from: string; to: string }, opts: DateDisplayOptions): string {
  return `Investigations opened ${plantDaysText(window, opts)}`;
}

/** What a cell of counts reads when every count is zero (screenshot check F2). */
export const NO_COUNTS = 'None';

/** The non-zero parts only, "<count> <word>": a zero says nothing a missing part would not (screenshot check F2). */
function nonZeroParts(parts: ReadonlyArray<readonly [number, string]>, number: (value: number) => string): string[] {
  return parts.filter(([count]) => count !== 0).map(([count, word]) => `${number(count)} ${word}`);
}

/** "2 open · 1 done · 1 cancelled" without the zeros (ruling 23.6, F2); overdue is the warning badge, never in these words. */
export function actionParts(actions: RcaPortfolioRowView['actions'], number: (value: number) => string): string[] {
  return nonZeroParts([[actions.open, 'open'], [actions.done, 'done'], [actions.cancelled, 'cancelled']], number);
}

/** The verdicts of the row's actions in the app's words (ruling 23.7: was "insufficient evidence", "pending"), zeros left out (F2). */
export function verdictParts(effectiveness: RcaPortfolioRowView['effectiveness'], number: (value: number) => string): string[] {
  return nonZeroParts(
    [
      [effectiveness.effective, 'Effective'],
      [effectiveness.notEffective, 'Not effective'],
      [effectiveness.insufficientEvidence, 'Not enough evidence yet'],
      [effectiveness.pending, 'Not verified yet'],
    ],
    number,
  );
}
