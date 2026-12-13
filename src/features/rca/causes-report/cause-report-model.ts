import type { RcaCauseReportQuery, RcaCauseReportSort } from '@/api/v2/types/rca-cause-report';
import { RCA_CAUSE_KINDS, type RcaCauseKind } from '@/api/v2/types/rca-causes';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export const ALL_KINDS = 'all';

/** Choices of the recurring-cause ranking (item 1.1); the ranking and the amounts are the server's. */
export interface CauseReportFilters {
  kind: RcaCauseKind | typeof ALL_KINDS;
  /** '' = every unit of your scope */
  unitId: string;
  sort: RcaCauseReportSort;
}

/** The band's cause kind, named by its options (page 22 ruling 22.1: an unlabelled "All kinds" would not say of what). */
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isKind = (value: string | null): value is RcaCauseKind => RCA_CAUSE_KINDS.some((kind) => kind === value);

export function filtersFromParams(params: URLSearchParams): CauseReportFilters {
  const kind = params.get('kind');
  const unitId = params.get('unitId') ?? '';
  return {
    kind: isKind(kind) ? kind : ALL_KINDS,
    unitId: UUID.test(unitId) ? unitId : '',
    sort: params.get('sort') === 'approvedLoss' ? 'approvedLoss' : 'cases',
  };
}

/** Only the choices that differ from the defaults, so the plain ranking keeps a clean URL. */
export function paramsFromFilters(filters: CauseReportFilters): Record<string, string> {
  const params: Record<string, string> = {};
  if (filters.kind !== ALL_KINDS) params.kind = filters.kind;
  if (filters.unitId) params.unitId = filters.unitId;
  if (filters.sort !== 'cases') params.sort = filters.sort;
  return params;
}

/** The server query; the money column is in USD, the only currency (owner decision 9), so none is sent. */
export function causeReportQuery(filters: CauseReportFilters): RcaCauseReportQuery {
  return {
    ...(filters.kind === ALL_KINDS ? {} : { kind: filters.kind }),
    ...(filters.unitId ? { unitId: filters.unitId } : {}),
    sort: filters.sort,
  };
}

/** "MIS-01 · Coupling misalignment": the code and its name in one cell (ruling S8). */
export const causeText = (item: { code: string; name: string }) => codeNameLabel(item);

/** The investigations behind a cause code (the RCA list filtered on the server by `causeCodeId`). */
export function causeCasesHref(causeCodeId: string): string {
  return `/rca?${new URLSearchParams({ causeCodeId }).toString()}`;
}

/** The band's phone summary in its options' words: "All units · All cause kinds" (ruling 22.1). */
export function bandSummary(filters: Pick<CauseReportFilters, 'kind'>, unitText: string): string {
  return `${unitText} · ${KIND_LABELS[filters.kind]}`;
}
