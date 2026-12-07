import { usePolicyCurrent, usePolicyVersions } from '@/api/v2/queries/plant-policies';
import type { PlantPolicyKind, PolicyVersionView } from '@/api/v2/types/plant-policies';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { actorText, useUserNames } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import type { PolicyFact } from './model/policy-facts';
import { PolicyVersionActions } from './policy-version-actions';
import { usePolicyFacts } from './use-policy-facts';

/** The facts a draft changes against the version in force (each fact once: the rest is the card's). */
function changedFacts(draft: readonly PolicyFact[], inForce: readonly PolicyFact[]): PolicyFact[] {
  const current = new Map(inForce);
  return draft.filter(([term, value]) => current.get(term) !== value);
}

function PendingVersion({ version, inForceFacts, stale }: { version: PolicyVersionView; inForceFacts: readonly PolicyFact[]; stale: boolean }) {
  const factsOf = usePolicyFacts(version.kind);
  const users = useUserNames();
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  const changes = changedFacts(factsOf(version.body), inForceFacts);
  return (
    <article className="space-y-1.5 border-t pt-3 text-sm first:border-t-0 first:pt-0" data-testid="policy-pending" data-stale={stale}>
      <header className="flex flex-wrap items-center gap-2">
        <h4 className="font-medium">Version {version.version} — awaiting approval</h4>
        {stale && (
          <StatusBadge tone="warning" icon={toneIcon('warning')}>
            Out of date
          </StatusBadge>
        )}
      </header>
      {stale && <p className="text-xs">Prepared from a version that is no longer in force; it can only be rejected. Draft again from the version in force.</p>}
      <ul className="list-inside list-disc">
        {changes.length === 0 ? <li>No change from the version in force</li> : changes.map(([term, value]) => <li key={term}>{`${term}: ${value}`}</li>)}
      </ul>
      {version.notes && <p className="text-xs">{version.notes}</p>}
      <p className="text-xs text-muted-foreground">
        Drafted by {actorText({ id: version.createdBy }, users.nameOf)} · {shortDateTime(version.effectiveFrom)}
        {version.requestedEffectiveFrom && ` · backdated to ${shortDateTime(version.requestedEffectiveFrom)}${version.backdateReason ? `: ${version.backdateReason}` : ''}`}
      </p>
      <PolicyVersionActions version={version} stale={stale} />
    </article>
  );
}

/**
 * The pending drafts of a kind's scope, each with what it changes and its decisions: the drafts prepared from the
 * version in force (`policy-versions/current`), then the stale ones, which only the full list of proposed versions
 * shows, marked "Out of date". Reused on the stop-policy, RCA and uncertainty pages (6.2).
 */
export function PendingPolicyVersions({ kind, unitId }: { kind: PlantPolicyKind; unitId: string | null }) {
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
        <PendingVersion key={version.id} version={version} inForceFacts={inForceFacts} stale={false} />
      ))}
      {stale.map((version) => (
        <PendingVersion key={version.id} version={version} inForceFacts={inForceFacts} stale />
      ))}
    </div>
  );
}
