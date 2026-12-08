import { Check, Column, Entity, Index } from 'typeorm';
import { TenantScopedEntity } from '../../common/entities/tenant-scoped.entity';
import type { CadenceRebuildV2View } from '../../v2/cadence/unit-period-grains-v2.view';

export const CADENCE_REBUILD_JOB_STATES = [
  'queued',
  'running',
  'completed',
  'failed',
] as const;
export type CadenceRebuildJobState =
  (typeof CADENCE_REBUILD_JOB_STATES)[number];

/**
 * A large PLA cadence approval run by the worker (P7 perf C, narrows D-P4-6): the request was checked (scope, role,
 * separation of duties, guards) when the approver asked; the job approves it and rebuilds the unit's periods in one
 * transaction under a lease (plan 1.5 pattern), recording the rebuild or the refusal code. While it is queued or
 * running the request is out of the approval inbox and cannot be decided again.
 */
@Entity('cadence_rebuild_jobs')
@Index('IDX_cadence_rebuild_jobs_state_created', ['state', 'createdAt'])
@Index('IDX_cadence_rebuild_jobs_request', ['tenantId', 'requestId'])
@Check(
  'CHK_cadence_rebuild_jobs_state',
  `"state" IN ('queued', 'running', 'completed', 'failed')`,
)
export class CadenceRebuildJob extends TenantScopedEntity {
  @Column({ name: 'request_id', type: 'uuid' })
  requestId: string;

  @Column({ name: 'unit_id', type: 'uuid' })
  unitId: string;

  @Column({ name: 'state', type: 'varchar', length: 16, default: 'queued' })
  state: CadenceRebuildJobState;

  /** the approver's optional reason, recorded on the approval audit row */
  @Column({ name: 'reason', type: 'text', nullable: true })
  reason: string | null;

  @Column({ name: 'result', type: 'jsonb', nullable: true })
  result: CadenceRebuildV2View | null;

  @Column({ name: 'error_code', type: 'varchar', length: 64, nullable: true })
  errorCode: string | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;

  /** the approver: the job approves as them */
  @Column({ name: 'requested_by', type: 'uuid', nullable: true })
  requestedBy: string | null;

  @Column({ name: 'lease_owner', type: 'text', nullable: true })
  leaseOwner: string | null;

  @Column({ name: 'lease_expiry', type: 'timestamptz', nullable: true })
  leaseExpiry: Date | null;

  @Column({ name: 'attempts', type: 'int', default: 0 })
  attempts: number;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt: Date | null;
}
