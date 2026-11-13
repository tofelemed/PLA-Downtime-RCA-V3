import { useReconciliation } from '@/api/v2/queries/period-overview';
import type { RevisionSelector } from '@/api/v2/types/period-overview';
import { WarningNote } from '@/features/ux-kit/report-look';

/**
 * On a period whose own run is declared (page 11 ruling 4; backend `declared-ledger.ts` `actualOf`): the statement's
 * actual comes from the production loss event, so an adjustment moves the measured actuals only. Nothing while the
 * read loads or fails; it never blocks the form. The fallback rule stands in the form's help.
 */
export function DeclaredBasisNote({ periodId, view }: { periodId: string; view: RevisionSelector }) {
  const reconciliation = useReconciliation(periodId, view);
  if (reconciliation.data?.lossBasis !== 'declared') return null;
  return (
    <WarningNote lead="Declared basis:" testId="adjustment-declared-note">
      the statement takes its actual from the production loss event, not from the measured actuals this adjustment corrects.
    </WarningNote>
  );
}
