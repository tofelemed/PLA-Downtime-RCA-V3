import { Button } from '@/features/ux-kit/controls/button';
import { useGeneratePeriods } from '@/api/v2/queries/plans';
import type { PlanVersionView } from '@/api/v2/types/plans';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { RefusalNotice } from '../components/refusal-notice';

export interface GeneratePeriodsNowProps {
  version: PlanVersionView;
  timezone: string;
  /** the accepted generation job, followed by the Periods card's progress */
  onAccepted?: (jobId: string) => void;
}

/**
 * "Generate periods" beside an Approve that waits for the periods: the Periods card's generation with the saved
 * distribution, so the approver need not look for it. Plan writers only; the approval rules do not change.
 */
export function GeneratePeriodsNow({ version, timezone, onAccepted }: GeneratePeriodsNowProps) {
  const { canWritePlans } = useCapabilities();
  const generate = useGeneratePeriods();
  if (!canWritePlans) return null;
  const run = async () => {
    const accepted = await generate.submit({ planId: version.planId, version: version.version }).catch(() => null);
    if (accepted) onAccepted?.(accepted.jobId);
  };
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => void run()} disabled={generate.isPending} data-testid="approve-generate-periods">
        {generate.isPending ? 'Generating…' : 'Generate periods'}
      </Button>
      <RefusalNotice error={generate.error} timezone={timezone} />
    </>
  );
}
