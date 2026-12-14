import type { RcaCauseReportItemView, RcaCauseReportQuery, RcaCauseReportSort } from '@/api/v2/types/rca-cause-report';
import { RCA_CAUSE_KINDS, type RcaCauseKind } from '@/api/v2/types/rca-causes';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';

export const ALL_KINDS = 'all';

/** Choices of the recurring-cause ranking (item 1.1); the ranking and the amounts are the server's. The unit is the header's. */
export interface CauseReportFilters {
  kind: RcaCauseKind | typeof ALL_KINDS;
  sort: RcaCauseReportSort;
}

/** The cause kind, named by its options (page 22 ruling 22.1: an unlabelled "All kinds" would not say of what). */
export const KIND_LABELS: Readonly<Record<CauseReportFilters['kind'], string>> = {
  all: 'All cause kinds',
  root: 'Root causes',
  direct: 'Direct causes',
  contributing: 'Contributing causes',
};

/** The rank toggle in the card head (ruling 22.2); "Approved loss" only with the money capability. */
export const SORT_LABELS: Readonly<Record<RcaCauseReportSort, string>> = {
  cases: 'Investigations',
  approvedLoss: 'Approved loss',
};

const isKind = (value: string | null): value is RcaCauseKind => RCA_CAUSE_KINDS.some((kind) => kind === value);

/** The choices from the URL with safe defaults; an old `unitId` is not read (the header unit is the one unit choice). */
export function filtersFromParams(params: URLSearchParams): CauseReportFilters {
  const kind = params.get('kind');
  return {
    kind: isKind(kind) ? kind : ALL_KINDS,
    sort: params.get('sort') === 'approvedLoss' ? 'approvedLoss' : 'cases',
  };
}

/** Only the choices that differ from the defaults, so the plain ranking keeps a clean URL. */
export function paramsFromFilters(filters: CauseReportFilters): Record<string, string> {
  const params: Record<string, string> = {};
  if (filters.kind !== ALL_KINDS) params.kind = filters.kind;
  if (filters.sort !== 'cases') params.sort = filters.sort;
  return params;
}

/**
 * The server query; the money column is in USD, the only currency (owner decision 9), so none is sent. The header unit
 * (owner P03 D3, as Bad actors) limits it to that unit; none = every unit the caller may read.
 */
export function causeReportQuery(filters: CauseReportFilters, unitId: string | null = null): RcaCauseReportQuery {
  return {
    ...(filters.kind === ALL_KINDS ? {} : { kind: filters.kind }),
    ...(unitId ? { unitId } : {}),
    sort: filters.sort,
  };
}

/** "Coupling misalignment · MIS-01": the name and its code on one line (the phone row, the bar's tooltip, aria names). */
export const causeText = (item: { code: string; name: string }) => codeNameLabel(item);

/** The investigations behind a cause code (the RCA list filtered on the server by `causeCodeId`): what a row opens. */
export function causeCasesHref(causeCodeId: string): string {
  return `/rca?${new URLSearchParams({ causeCodeId }).toString()}`;
}

/** The approved loss in US dollars as sent; undefined when the cause has none in USD. */
export function usdLossOf(item: Pick<RcaCauseReportItemView, 'approvedLoss'>) {
  return (item.approvedLoss.values ?? []).find((value) => value.currency === REPORTING_CURRENCY);
}

/** A cause whose linked approved loss is partly or not valued (an amount the "!" says is incomplete). */
export function hasUnvaluedLoss(item: Pick<RcaCauseReportItemView, 'approvedLoss'>): boolean {
  const usd = usdLossOf(item);
  return item.approvedLoss.lines > 0 && usd !== undefined && (usd.amount === null || usd.status === 'mixed');
}

/** The card's one "!" (owner P01 D4): approved loss left unvalued in some rows, for money roles only. */
export function noticeLinesOf(items: readonly RcaCauseReportItemView[] | undefined, withMoney: boolean): string[] {
  if (!withMoney || !items?.some(hasUnvaluedLoss)) return [];
  return ['Approved loss is incomplete: some linked loss has no approved price (“Not valued”, “partly valued”).'];
}

/** The figure a bar draws, the chosen ranking's server figure: investigations, or the approved loss in USD (null = none). */
export function barFigureOf(item: RcaCauseReportItemView, sort: RcaCauseReportSort): string | null {
  if (sort === 'cases') return String(item.cases);
  return usdLossOf(item)?.amount ?? null;
}
