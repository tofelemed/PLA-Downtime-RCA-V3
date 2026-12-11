import { useSourceAuthorityInForce } from '@/api/v2/queries/source-authority';
import { Button } from '@/components/ui/button';
import { isBuiltInDefaultStart } from '@/features/ux-kit/format/built-in-default';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { isPolicyNotApproved } from '@/features/ux-kit/errors/policy-not-approved';

export interface AppliesToLineProps {
  unitId: string;
  unitName: string;
  timezone: string;
}

/**
 * The card's first line (page 58 ruling 4): the version that applies to the chosen unit, from the in-force read —
 * "Applies to HDPE Extruder 1: version 1 of this unit, since 17 Oct 05:30" or "the plant-wide version 1, …". Its ranked
 * sources are not repeated; they are on the version's block below. With nothing approved yet (422 POLICY_NOT_APPROVED, a
 * new plant) it says so: a state, not a failure (S1).
 */
export function AppliesToLine({ unitId, unitName, timezone }: AppliesToLineProps) {
  const current = useSourceAuthorityInForce(unitId);
  const { shortDateTime } = useShortForms(timezone);
  if (isPolicyNotApproved(current.error)) {
    return (
      <p className="text-sm font-medium" data-testid="authority-in-force">
        {`Applies to ${unitName}: no approved version yet. Approve a version below, or draft one with New version.`}
      </p>
    );
  }
  if (current.isError) {
    return (
      <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-danger">
        What applies to {unitName} could not be loaded.
        <Button variant="outline" onClick={() => void current.refetch()}>
          Retry
        </Button>
      </p>
    );
  }
  if (!current.data) return <p className="text-sm text-muted-foreground">Loading what applies to {unitName}…</p>;
  const { version, unitId: scope, effectiveFrom } = current.data;
  const since = isBuiltInDefaultStart(effectiveFrom) ? 'from the start' : `since ${shortDateTime(effectiveFrom)}`;
  const which = scope ? `version ${version} of this unit` : `the plant-wide version ${version}`;
  return (
    <p className="text-sm font-medium" data-testid="authority-in-force">
      {`Applies to ${unitName}: ${which}, ${since}`}
    </p>
  );
}
