import { usePlanVersions } from '@/api/v2/queries/plans';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { inForceOf, versionOptionLabel } from '../model/plan-version-facts';
import type { PlanVersionParam } from '../hooks/use-plan-version-param';

/**
 * The band's version select (page 34 ruling 3, Ask 34.3): every version newest first, marking the version in force, not
 * the latest (UI review 34.13, owner D28): "Version 3 · Draft", "Version 2 · Approved (in force)", "Version 1 ·
 * Superseded"; choosing writes `?version=<n>`. While the history loads it holds the shown version only.
 */
export function VersionSelect({ planId, param }: { planId: string; param: PlanVersionParam }) {
  const versions = flattenPages(usePlanVersions(planId).data?.pages);
  const byNumber = new Map(versions.map((v) => [String(v.version), v]));
  const inForce = inForceOf(versions);
  const options = versions.length > 0 ? versions.map((v) => String(v.version)) : [String(param.shown)];
  const labelOf = (value: string) => {
    const version = byNumber.get(value);
    return version ? versionOptionLabel(version, inForce) : `Version ${value}`;
  };
  return <BandSelect id="planVersion" label="Version" value={String(param.shown)} options={options} labelOf={labelOf} onChange={(value) => param.setVersion(Number(value))} widthClass="sm:w-64" />;
}
