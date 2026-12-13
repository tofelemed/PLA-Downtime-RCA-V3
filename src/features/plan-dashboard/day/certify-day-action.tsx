import { useId } from 'react';
import { useCertifyDay } from '@/api/v2/queries/production-days';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { usePeriodDay } from '../components/day-state-label';
import { usePeriodRegime } from '../hooks/use-period-regime';
import { CertifyDayButton } from './certify-day-button';

const SUBMITTED = 'You submitted a period of this day: another manager certifies it.';

/**
 * "Certify the day" of the period's production day (owner P02 D10): in the page header on a whole-day period, in the
 * Close checks' day row on a shift day. Offered to plant management while the day is ready; a submitter of one of its
 * periods is refused (the reason on hover; SuperAdmin may). The confirmation repeats the server's roll-up; a refusal
 * stays inside it. The server decides.
 */
export function CertifyDayAction({ periodId }: { periodId: string }) {
  const { canCertifyDay, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  const reasonId = useId();
  const certify = useCertifyDay();
  const { period, day } = usePeriodDay(periodId);
  const { isDay, isDeclared } = usePeriodRegime({ ...day, unitId: period?.unitId ?? '' });
  if (!day || !period || !canCertifyDay || day.state !== 'ready') return null;
  const submitted = !isSuperAdmin && day.periods.some((p) => p.submittedBy === userId);
  return (
    <>
      <CertifyDayButton day={day} disabled={certify.isPending || submitted} describedBy={submitted ? reasonId : undefined} onCertify={() => certify.submit({ unitId: period.unitId, localDate: period.localDate })} isDay={isDay} declared={isDeclared}>
        {certify.error ? <FriendlyErrorAlert error={certify.error} /> : null}
      </CertifyDayButton>
      <DisabledReason id={reasonId} reason={submitted ? SUBMITTED : null} />
    </>
  );
}
