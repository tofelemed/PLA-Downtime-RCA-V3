import { usePolicyCurrent, usePolicyVersions } from '@/api/v2/queries/plant-policies';
import type { PlantPolicyKind, PolicyVersionView } from '@/api/v2/types/plant-policies';
import { PendingVersion, type PendingHeadingLevel } from './pending-version';
import { usePolicyFacts } from './use-policy-facts';

/**
 * The pending drafts of a kind's scope, each with what it changes and its decisions: the drafts prepared from the
 * version in force (`policy-versions/current`), then the stale ones, which only the full list of proposed versions
 * shows, marked "Out of date". Reused on the stop-policy, RCA and uncertainty pages (6.2); the first two place it
 * directly under the page title (`headingLevel` 2).
 */
export function PendingPolicyVersions({ kind, unitId, headingLevel }: { kind: PlantPolicyKind; unitId: string | null; headingLevel?: PendingHeadingLevel }) {
  const current = usePolicyCurrent(kind, unitId);
  const proposed = usePolicyVersions(kind, { unitId, state: 'proposed' });
  const factsOf = usePolicyFacts(kind);
  const drafts = current.data?.drafts ?? [];
  const inForce = current.data?.inForce;
  const live = new Set(drafts.map((draft) => draft.id));
  const isStale = (version: PolicyVersionView) => !live.has(version.id) && version.unitId === unitId && version.basedOnId !== (inForce?.id ?? null);
  const stale = current.data ? (proposed.data?.items ?? []).filter(isStale) : [];
  if (drafts.length === 0 && stale.length === 0) return null;
  const inForceFacts = inForce ? factsOf(inForce.body) : [];
  return (
    <div className="space-y-3 rounded-md bg-surface-raised p-3" data-testid="policy-pending-list">
      {drafts.map((version) => (
        <PendingVersion key={version.id} version={version} inForceFacts={inForceFacts} stale={false} headingLevel={headingLevel} />
      ))}
      {stale.map((version) => (
        <PendingVersion key={version.id} version={version} inForceFacts={inForceFacts} stale headingLevel={headingLevel} />
      ))}
    </div>
  );
}
