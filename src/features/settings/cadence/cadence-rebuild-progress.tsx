import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateForChange } from '@/api/v2/queries/invalidation';
import { useCadenceRebuildJob } from '@/api/v2/queries/unit-cadence';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { CadenceRebuildJobView } from '@/api/v2/types/unit-cadence';
import { refusalTitle } from '@/features/ux-kit/errors';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

const WAITING = 'Approval accepted: the periods are being rebuilt. This can take a few minutes.';

/** The sentence for the job's state: the server's rebuild counts, its refusal, or that it is still applying. */
function statusText(job: CadenceRebuildJobView | undefined, number: (value: number) => string): string {
  if (job?.state === 'completed' && job.result) return `Approved: ${number(job.result.retiredPeriods)} periods retired, ${number(job.result.createdPeriods)} created`;
  if (job?.state === 'failed') return `The approval was not applied: ${refusalTitle(job.errorCode ?? 'INTERNAL_ERROR', null)}`;
  return WAITING;
}

/**
 * A large cadence approval applied by a worker job (P7 perf C), followed until it ends: the server's rebuild counts or
 * its refusal as is. Once it ends the cadence reads refresh (cache invalidation only; nothing is written).
 */
export function CadenceRebuildProgress({ jobId }: { jobId: string }) {
  const { number } = useNumberFormat();
  const job = useCadenceRebuildJob(jobId).data;
  const queryClient = useQueryClient();
  const tenantId = useV2TenantId();
  const ended = job?.state === 'completed' || job?.state === 'failed';
  useEffect(() => {
    if (tenantId && ended) void invalidateForChange(queryClient, { tenantId, entityType: 'unit_period_grain' });
  }, [ended, tenantId, queryClient]);
  const tone = job?.state === 'failed' ? 'text-status-danger-fg' : job?.state === 'completed' ? '' : 'text-muted-foreground';
  return (
    <p className={`text-sm ${tone}`} role="status" data-testid="cadence-rebuild-status" data-state={job?.state ?? 'queued'}>
      {statusText(job, number)}
    </p>
  );
}
