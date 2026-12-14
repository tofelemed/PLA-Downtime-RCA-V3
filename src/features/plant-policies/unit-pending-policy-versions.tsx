import { usePolicyCurrent, usePolicyVersions } from '@/api/v2/queries/plant-policies';
import type { PlantPolicyKind, PolicyVersionView } from '@/api/v2/types/plant-policies';
import { useUnitNames } from '@/features/settings/loss-accounting/use-unit-names';
import { PendingVersion, type PendingHeadingLevel } from './pending-version';
import { usePolicyFacts } from './use-policy-facts';

/** A unit's draft, read against that unit's version in force; out of date when it was not prepared from it. */
function UnitDraft({ version, unitName, headingLevel }: { version: PolicyVersionView; unitName: string; headingLevel?: PendingHeadingLevel }) {
  const current = usePolicyCurrent(version.kind, version.unitId);
  const factsOf = usePolicyFacts(version.kind);
  const inForce = current.data?.inForce;
  const stale = current.data ? !current.data.drafts.some((draft) => draft.id === version.id) : false;
  return <PendingVersion version={version} inForceFacts={inForce ? factsOf(inForce.body) : []} stale={stale} unitName={unitName} headingLevel={headingLevel} />;
}

/**
 * The unit-scoped drafts of a kind on its plant-wide Plant rules card (review M4): an adopted tolerance or a unit
 * coverage gate waits here too, named by its unit, so the approval inbox's link to the card always shows the draft.
 */
export function UnitPendingPolicyVersions({ kind, shown, headingLevel }: { kind: PlantPolicyKind; /** only a plant-wide card lists them */ shown: boolean; headingLevel?: PendingHeadingLevel }) {
  const proposed = usePolicyVersions(kind, { state: 'proposed' });
  const unitName = useUnitNames();
  const drafts = (proposed.data?.items ?? []).filter((version) => version.unitId !== null);
  if (!shown || drafts.length === 0) return null;
  return (
    <div className="space-y-3 rounded-md bg-surface-raised p-3" data-testid="policy-unit-pending-list">
      {drafts.map((version) => (
        <UnitDraft key={version.id} version={version} unitName={unitName(version.unitId) ?? 'a unit'} headingLevel={headingLevel} />
      ))}
    </div>
  );
}
