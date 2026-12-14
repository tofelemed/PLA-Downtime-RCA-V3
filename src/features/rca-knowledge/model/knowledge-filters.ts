import type { RcaKnowledgeFilters } from '@/api/v2/queries/rca-knowledge';
import type { ViewMode } from '@/features/pla-analytics/model/view-modes';

export const ALL = 'all';

export type PublishedChoice = typeof ALL | 'published' | 'unpublished';

/** What the band holds (select values use `ALL` for "no filter"). */
export interface KnowledgeFilterState {
  text: string;
  unitId: string;
  /** page 24 Ask A2: the entry's asset, or an asset of an event linked to its investigation (server rule) */
  assetId: string;
  reasonCodeId: string;
  published: PublishedChoice;
}

export const EMPTY_FILTERS: KnowledgeFilterState = { text: '', unitId: ALL, assetId: ALL, reasonCodeId: ALL, published: ALL };

/** The State field's options, in their words (page 24 rulings 3 and 6). */
export const PUBLISHED_CHOICES: readonly PublishedChoice[] = [ALL, 'published', 'unpublished'];

export const PUBLISHED_LABELS: Readonly<Record<PublishedChoice, string>> = {
  all: 'Published and unpublished',
  published: 'Published only',
  unpublished: 'Unpublished only',
};

/** Page 24 ruling 2: what this plant learned, and what other plants shared (`?view=shared`). */
export const KNOWLEDGE_VIEWS: readonly ViewMode[] = [
  { value: 'entries', label: 'Entries' },
  { value: 'shared', label: 'From other plants' },
];

const pick = (value: string) => (value === ALL ? undefined : value);

/** Band state → server query (`q` is the debounced, trimmed text); nothing is filtered locally. */
export function toKnowledgeQuery(state: KnowledgeFilterState, q: string): RcaKnowledgeFilters {
  return {
    q: q.trim() || undefined,
    unitId: pick(state.unitId),
    assetId: pick(state.assetId),
    reasonCodeId: pick(state.reasonCodeId),
    published: state.published === ALL ? undefined : state.published === 'published',
  };
}

const choice = (value: string | null) => (value && value !== ALL ? value : ALL);

/**
 * Filters kept in the URL (`?q=&assetId=&reasonCodeId=&published=`), so Back and links keep them. The unit is the
 * header's (owner P03 D3, as RCA analysis): an old `?unitId=` is not read, and the page lays the header unit on top.
 */
export function filtersFromParams(params: URLSearchParams): KnowledgeFilterState {
  const published = params.get('published');
  return {
    text: params.get('q') ?? '',
    unitId: ALL,
    assetId: choice(params.get('assetId')),
    reasonCodeId: choice(params.get('reasonCodeId')),
    published: published === 'published' || published === 'unpublished' ? published : ALL,
  };
}

export function paramsFromFilters(state: KnowledgeFilterState): Record<string, string> {
  const entries: Array<[string, string]> = [
    ['q', state.text.trim()],
    ['assetId', state.assetId],
    ['reasonCodeId', state.reasonCodeId],
    ['published', state.published],
  ];
  return Object.fromEntries(entries.filter(([, value]) => value !== '' && value !== ALL));
}

/**
 * The header unit laid on the URL's filters (page 24 ruling 4): an asset known to belong to another unit is not applied;
 * one whose unit is not known yet (the directory still loading) is kept, so the list is not read twice.
 */
export function withHeaderUnit(state: KnowledgeFilterState, unitId: string | null, assetUnitOf: (assetId: string) => string | undefined): KnowledgeFilterState {
  const unit = unitId ?? ALL;
  const assetUnit = state.assetId === ALL ? undefined : assetUnitOf(state.assetId);
  const keepAsset = unit === ALL || assetUnit === undefined || assetUnit === unit;
  return { ...state, unitId: unit, assetId: keepAsset ? state.assetId : ALL };
}

/** Another unit (page 24 ruling 4): an asset that does not belong to it is cleared; every unit keeps the asset. */
export function withUnit(state: KnowledgeFilterState, unitId: string, assetUnitOf: (assetId: string) => string | undefined): KnowledgeFilterState {
  const keepAsset = state.assetId === ALL || unitId === ALL || assetUnitOf(state.assetId) === unitId;
  return { ...state, unitId, assetId: keepAsset ? state.assetId : ALL };
}

/** Whether the list is narrowed at all: the empty list then says "No entry matches these filters." (ruling 14). */
export function hasAnyFilter(state: KnowledgeFilterState): boolean {
  return state.text.trim() !== '' || [state.unitId, state.assetId, state.reasonCodeId, state.published].some((value) => value !== ALL);
}

export interface BandNames {
  unit: (id: string) => string;
  asset: (id: string) => string;
  /** "CODE · Name", as the Reason code field lists it */
  reason: (id: string) => string;
}

/** The phone band's button (ruling 3): unit and state always, then the asset, reason code and search text when set. */
export function bandSummary(state: KnowledgeFilterState, names: BandNames): string {
  const text = state.text.trim();
  return [
    state.unitId === ALL ? 'All units' : names.unit(state.unitId),
    state.assetId === ALL ? null : names.asset(state.assetId),
    state.reasonCodeId === ALL ? null : names.reason(state.reasonCodeId),
    PUBLISHED_LABELS[state.published],
    text ? `“${text}”` : null,
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');
}

/** Labels of the server's quality factors (`src/domain/rca/knowledge-quality.ts`). */
export const QUALITY_FACTOR_LABELS: Readonly<Record<string, string>> = {
  rootCause: 'Root cause written',
  problem: 'Problem statement',
  recommendations: 'Recommendations',
  actions: 'Actions tracked',
  effective: 'Verified effective',
  scope: 'Unit or asset named',
  sourceCase: 'Linked investigation',
  feedback: 'Helpful votes',
};

export const MATCH_LABELS: Readonly<Record<string, string>> = {
  failure_mode: 'same failure mode',
  asset: 'same asset',
  reason: 'same reason',
  unit: 'same unit',
  text: 'similar words',
};

/** Roles that may publish (backend `RCA_WRITERS`; SuperAdmin / OrgAdmin hold every scope role). */
const PUBLISHER_ROLES = ['SuperAdmin', 'OrgAdmin', 'reliability_engineer', 'manager_approver'];

export function canPublishKnowledge(roles: readonly string[]): boolean {
  return roles.some((role) => PUBLISHER_ROLES.includes(role));
}

/** Roles that may share a lesson with the other plants (backend `@Roles('manager_approver')`, SME CA9). */
const SHARER_ROLES = ['SuperAdmin', 'OrgAdmin', 'manager_approver'];

export function canShareKnowledge(roles: readonly string[]): boolean {
  return roles.some((role) => SHARER_ROLES.includes(role));
}
