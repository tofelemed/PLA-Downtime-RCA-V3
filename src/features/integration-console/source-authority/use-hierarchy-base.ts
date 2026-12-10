import { useSourceAuthorityInForce, useSourceAuthorityVersions } from '@/api/v2/queries/source-authority';
import type { SourceAuthorityPolicyView, SourceAuthorityVersionView } from '@/api/v2/types/source-authority';
import { isPolicyNotApproved } from '@/features/ux-kit/errors/policy-not-approved';
import type { QueryLike } from '@/features/ux-kit/data-state-of';

export interface HierarchyBase {
  /** the query the editor's DataState follows */
  query: QueryLike & { refetch: () => unknown };
  /** false while loading or after a failure: the form is not shown */
  ready: boolean;
  /** the version the draft starts from (null: the default form) */
  policy: SourceAuthorityPolicyView | null;
  /** remounts the form when its starting point changes */
  key: string;
}

/** The newest version of the scope (versions come newest first): the unit's own, else the plant-wide one. */
export function newestOfScope(versions: readonly SourceAuthorityVersionView[], unitId: string | null): SourceAuthorityVersionView | null {
  const own = versions.find((version) => version.unitId === unitId);
  return own ?? versions.find((version) => version.unitId === null) ?? null;
}

/**
 * Where a new source priority draft starts (S1, owner 10 Dec 2026): the version in force for the scope; when nothing is
 * approved yet (422 POLICY_NOT_APPROVED, a new plant) the newest version of the scope, or the default form, so the first
 * proposal can still be written.
 */
export function useHierarchyBase(unitId: string, scope: 'unit' | 'plant'): HierarchyBase {
  const scopedUnit = scope === 'unit' ? unitId : null;
  const inForce = useSourceAuthorityInForce(scopedUnit);
  const versions = useSourceAuthorityVersions(unitId);
  return isPolicyNotApproved(inForce.error) ? fromNewest(versions, scopedUnit, scope) : fromInForce(inForce, scope);
}

type InForceQuery = ReturnType<typeof useSourceAuthorityInForce>;
type VersionsQuery = ReturnType<typeof useSourceAuthorityVersions>;

function fromInForce(inForce: InForceQuery, scope: string): HierarchyBase {
  const data = inForce.data;
  return { query: inForce, ready: Boolean(data), policy: data?.policy ?? null, key: `${scope}-${data?.policyId ?? 'none'}` };
}

function fromNewest(versions: VersionsQuery, unitId: string | null, scope: string): HierarchyBase {
  const newest = newestOfScope(versions.data?.items ?? [], unitId);
  const ready = !versions.isLoading && !versions.isError;
  return { query: versions, ready, policy: newest?.policy ?? null, key: `${scope}-draft-${newest?.id ?? 'default'}` };
}
