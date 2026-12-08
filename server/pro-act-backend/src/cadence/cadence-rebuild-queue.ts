import { ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import type { JobAccepted } from '../v2/common/response';
import { CadenceRebuildJob } from './entities/cadence-rebuild-job.entity';

/** Where the 202 answer points: the job's status read. */
export const rebuildJobStatusUrl = (jobId: string) =>
  `/api/v2/unit-period-grains/rebuild-jobs/${jobId}`;

/** Queues the approval of a request whose rebuild is too large for the request (P7 perf C); answers the 202 body. */
export async function enqueueCadenceRebuild(
  manager: EntityManager,
  context: RequestContext,
  job: {
    tenantId: string;
    requestId: string;
    unitId: string;
    reason: string | null;
  },
): Promise<JobAccepted> {
  const saved = await manager.save(
    manager.create(CadenceRebuildJob, {
      ...job,
      state: 'queued',
      requestedBy: context.userId,
      createdBy: context.userId,
      updatedBy: context.userId,
    }),
  );
  return { jobId: saved.id, statusUrl: rebuildJobStatusUrl(saved.id) };
}

/** A request whose approval is queued or running is decided by that job only: 409 CADENCE_REBUILD_QUEUED. */
export async function assertNoQueuedRebuild(
  manager: EntityManager,
  tenantId: string,
  requestId: string,
): Promise<void> {
  const [active] = await manager.query<Array<{ id: string }>>(
    `SELECT "id" FROM "cadence_rebuild_jobs"
      WHERE "tenant_id" = $1 AND "request_id" = $2 AND "state" IN ('queued', 'running') LIMIT 1`,
    [tenantId, requestId],
  );
  if (!active) return;
  throw new ConflictException({
    code: 'CADENCE_REBUILD_QUEUED',
    message: 'the approval of this request is being applied by a job',
    details: { jobId: active.id, statusUrl: rebuildJobStatusUrl(active.id) },
  });
}
