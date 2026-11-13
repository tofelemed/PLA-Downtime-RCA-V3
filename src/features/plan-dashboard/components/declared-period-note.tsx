import { useReconciliation } from '@/api/v2/queries/period-overview';
import type { RevisionSelector } from '@/api/v2/types/period-overview';
import { WarningNote } from '@/features/ux-kit/report-look';

export interface DeclaredPeriodNoteProps {
  periodId: string;
  view: RevisionSelector;
  /** what the form's record does not move on a declared period, after the lead "Declared basis:" */
  text: string;
  testId?: string;
}

/**
 * On a period whose own run is declared (pages 11 and 12, ruling 4; backend `declared-ledger.ts` `actualOf`): the
 * statement's actual comes from the production loss event, so the form's record moves the measured actuals only.
 * Nothing while the read loads or fails; it never blocks the form. The fallback rule stands in the form's help.
 */
export function DeclaredPeriodNote({ periodId, view, text, testId }: DeclaredPeriodNoteProps) {
  const reconciliation = useReconciliation(periodId, view);
  if (reconciliation.data?.lossBasis !== 'declared') return null;
  return (
    <WarningNote lead="Declared basis:" testId={testId}>
      {text}
    </WarningNote>
  );
}
