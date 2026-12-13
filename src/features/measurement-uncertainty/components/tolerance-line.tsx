import type { UseQueryResult } from '@tanstack/react-query';
import type { ToleranceInForceView } from '@/api/v2/types/uncertainty';
import { Button } from '@/features/ux-kit/controls/button';
import { PendingPolicyVersions } from '@/features/plant-policies/pending-policy-versions';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { budgetInstant } from '../model/budget-dates';
import { useBudgetDateContext } from './use-budget-date-context';
import { staleToleranceText, toleranceSizeText } from '../model/tolerance-text';

/**
 * A version's start worth naming: the plant's default version is seeded in force from the epoch, meaning "from the
 * start" (UI review 38.2), so a start at or before 1 Jan 1970 names no date.
 */
const namedStart = (effectiveFrom: string | null): effectiveFrom is string => effectiveFrom !== null && Date.parse(effectiveFrom) > 0;

/** "version" and its number joined by a no-break space, so a narrow line never leaves the number alone (UI review 38.11). */
const VERSION_GAP = '\u00a0';

/**
 * The card's first line (page 38 ruling 24, Ask 2): "Tolerance in force: absolute 1.000 t · from pellet_outlet ·
 * version 3 since 14 Oct 06:00" — the server's version and value, formatted only — and, when the tolerance no longer
 * equals its budget's U or its budget is gone, a "!" after it saying so (UI review 38.7, owner P01 D4); then the unit's tolerance
 * versions awaiting a second person's approval, an adopted budget's among them (C02).
 */
export function ToleranceLine({ query, timezone, unitId }: { query: UseQueryResult<ToleranceInForceView>; timezone: string; unitId: string }) {
  const format = useNumberFormat();
  const ctx = useBudgetDateContext(timezone);
  if (query.isError) {
    return (
      <div className="space-y-1">
        <p className="flex flex-wrap items-center gap-2 text-sm" data-testid="tolerance-in-force" role="status">
          <span>The unit’s tolerance in force could not be read.</span>
          <Button type="button" size="sm" variant="secondary" onClick={() => void query.refetch()}>Retry</Button>
        </p>
        <PendingPolicyVersions kind="reconciliation_tolerance" unitId={unitId} />
      </div>
    );
  }
  const t = query.data;
  if (!t) return null;
  const version = t.version === null ? '' : ` · ${t.scope === 'plant' ? 'plant-wide version' : 'version'}${VERSION_GAP}${t.version}${namedStart(t.effectiveFrom) ? ` since ${budgetInstant(t.effectiveFrom, ctx)}` : ''}`;
  const stale = staleToleranceText(t, format);
  return (
    <div className="space-y-1">
      <p className="flex flex-wrap items-center gap-x-2 text-sm">
        <span data-testid="tolerance-in-force"><span className="text-muted-foreground">Tolerance in force:</span> {toleranceSizeText(t, format)}{version}</span>
        {stale && <WarnGlyph text={stale} testId="tolerance-stale" />}
      </p>
      <PendingPolicyVersions kind="reconciliation_tolerance" unitId={unitId} />
    </div>
  );
}
