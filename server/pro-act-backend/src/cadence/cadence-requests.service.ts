import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { requireUnitRole } from '../auth/roles/require-unit-role';
import {
  anonymousContext,
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { scopedQuery } from '../common/query/scoped-query';
import type { DayRange } from '../periods/day-blockers';
import { PeriodRebuildService } from '../periods/period-rebuild.service';
import {
  assertNotAuthor,
  invalidReference,
  invalidTransition,
  notFound,
} from '../profiles/profile-errors';
import { actorOf } from '../reconciliation/workflow-recorder';
import {
  LOSS_ACCOUNTING_APPROVERS,
  LOSS_ACCOUNTING_WRITERS,
} from '../v2/loss-accounting/loss-accounting-roles';
import {
  CreateUnitCadenceV2Dto,
  UnitCadenceListQueryDto,
} from '../v2/cadence/unit-period-grains-v2.dto';
import { JobAccepted, ListResponse } from '../v2/common/response';
import {
  CadenceRebuildV2View,
  toUnitCadenceRequestView,
  UnitCadenceRequestV2View,
  UnitPeriodGrainV2View,
} from '../v2/cadence/unit-period-grains-v2.view';
import {
  applyApproval,
  approvalRange,
  auditCadence,
  firstRow,
} from './cadence-approval-steps';
import { insertRequest, planRequest, runGuards } from './cadence-request-plan';
import {
  measureRebuild,
  rebuildLimits,
  rebuildRunsAsJob,
} from './cadence-rebuild-size';
import {
  assertNoQueuedRebuild,
  enqueueCadenceRebuild,
} from './cadence-rebuild-queue';
import { cadencePreview } from './cadence-preview';
import {
  CadencePreview,
  UnitPeriodGrain,
} from './entities/unit-period-grain.entity';
import { listCadenceRows } from './unit-cadence-list';

const WHAT = 'PLA cadence';

/** An approval applied in the request (200), or queued as a worker job because its rebuild is large (202). */
export type CadenceApproval =
  | { kind: 'done'; body: UnitCadenceRequestV2View }
  | { kind: 'job'; body: JobAccepted };

/** The job that applies a queued approval: the request, its tenant, the approver and their reason. */
export interface QueuedApproval {
  tenantId: string;
  requestId: string;
  requestedBy: string | null;
  reason: string | null;
}

/** Serialises the cadence writes of one unit until the transaction ends. */
async function lockUnitCadence(
  manager: EntityManager,
  tenantId: string,
  unitId: string,
): Promise<void> {
  await manager.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
    `unit_period_grains:${tenantId}:${unitId}`,
  ]);
}

/**
 * Two-person PLA cadence requests (P4 4.2a, D-P4-2): a loss accounting writer on the unit requests shift or
 * production-day periods from a date (with an until date, a return row restores the grain in force there); another
 * loss accounting approver approves or rejects the whole request, never its author unless a SuperAdmin. Under the
 * unit's lock, the request and the approval run the guards in order: an open request of the unit (409
 * CADENCE_REQUEST_PENDING), the timeline rules (422 CADENCE_*), the range size (422 WINDOW_TOO_LARGE), the declared
 * basis of a day row (422 DAY_CADENCE_NEEDS_DECLARED) and approved days (422 CADENCE_DAY_APPROVED). Approval then
 * rebuilds the unit's periods over the request's dates (Task 4.5, `PeriodRebuildService`, refusing a blocked date):
 * in the request when the rebuild is small, else in a worker job (P7 perf C, 202 + job id; the request stays proposed
 * and cannot be decided again until the job ends).
 */
@Injectable()
export class CadenceRequestsService {
  private readonly manager: EntityManager;

  constructor(
    @InjectRepository(UnitPeriodGrain)
    readonly rows: Repository<UnitPeriodGrain>,
    private readonly rebuild: PeriodRebuildService,
  ) {
    this.manager = rows.manager;
  }

  list(
    context: RequestContext,
    query: UnitCadenceListQueryDto,
  ): Promise<ListResponse<UnitPeriodGrainV2View>> {
    return listCadenceRows(this.rows, context, query);
  }

  request(
    context: RequestContext,
    dto: CreateUnitCadenceV2Dto,
  ): Promise<UnitCadenceRequestV2View> {
    const tenantId = requireTenantId(context);
    return this.manager.transaction(async (manager) => {
      await this.assertReferences(manager, tenantId, dto);
      await requireUnitRole(
        manager,
        context,
        dto.unitId,
        LOSS_ACCOUNTING_WRITERS,
      );
      await lockUnitCadence(manager, tenantId, dto.unitId);
      await this.assertNoOpenRequest(manager, tenantId, dto.unitId);
      const plan = await planRequest(manager, tenantId, dto);
      await runGuards(manager, plan.range, dto.grain);
      const preview = await cadencePreview(manager, plan.range);
      const saved = await insertRequest(manager, context, {
        dto,
        rows: plan.rows,
        preview,
      });
      await auditCadence(manager, context, saved, {
        step: 'requested',
        reason: null,
      });
      return toUnitCadenceRequestView(saved, preview);
    });
  }

  approve(
    context: RequestContext,
    requestId: string,
    reason?: string,
  ): Promise<CadenceApproval> {
    return this.manager.transaction(async (manager) => {
      const rows = await this.lockedProposed(context, manager, requestId);
      const range = await approvalRange(manager, rows);
      await runGuards(manager, range, firstRow(rows).grain);
      const limits = rebuildLimits();
      const size = await measureRebuild(manager, range, limits);
      if (rebuildRunsAsJob(size, limits)) {
        const body = await enqueueCadenceRebuild(manager, context, {
          tenantId: range.tenantId,
          requestId,
          unitId: range.unitId,
          reason: reason?.trim() || null,
        });
        return { kind: 'job', body };
      }
      const rebuild = await this.applyAndRebuild(manager, context, {
        rows,
        range,
        reason: reason ?? null,
      });
      return { kind: 'done', body: await decidedView(manager, rows, rebuild) };
    });
  }

  /**
   * The worker side of a queued approval: under the unit's lock the request must still be proposed, the guards run
   * again and the approval is applied as the approver who asked for it (scope, role and separation of duties were
   * checked then). `record` writes the job's result in the same transaction (P7 review M1: a crash after the commit
   * cannot leave a rebuilt job to be claimed again); if it throws, the rebuild rolls back. Returns what was rebuilt;
   * a refusal throws its usual exception.
   */
  applyQueued(
    job: QueuedApproval,
    record: (
      manager: EntityManager,
      rebuild: CadenceRebuildV2View,
    ) => Promise<void>,
  ): Promise<CadenceRebuildV2View> {
    return this.manager.transaction(async (manager) => {
      const found = await manager.findBy(UnitPeriodGrain, {
        tenantId: job.tenantId,
        requestId: job.requestId,
      });
      if (found.length === 0) throw notFound('PLA cadence request');
      await lockUnitCadence(manager, job.tenantId, firstRow(found).unitId);
      const rows = await manager.findBy(UnitPeriodGrain, {
        id: In(found.map((row) => row.id)),
      });
      const state = firstRow(rows).state;
      if (state !== 'proposed') throw invalidTransition(WHAT, state, 'decided');
      const range = await approvalRange(manager, rows);
      await runGuards(manager, range, firstRow(rows).grain);
      const rebuild = await this.applyAndRebuild(manager, queuedContext(job), {
        rows,
        range,
        reason: job.reason,
      });
      await record(manager, rebuild);
      return rebuild;
    });
  }

  reject(
    context: RequestContext,
    requestId: string,
    reason: string,
  ): Promise<UnitCadenceRequestV2View> {
    return this.manager.transaction(async (manager) => {
      const rows = await this.lockedProposed(context, manager, requestId);
      await manager.update(
        UnitPeriodGrain,
        { id: In(rows.map((row) => row.id)) },
        {
          state: 'rejected',
          rejectedBy: context.userId,
          rejectedAt: new Date(),
          rejectionReason: reason.trim(),
          updatedBy: context.userId,
        },
      );
      await auditCadence(manager, context, rows, { step: 'rejected', reason });
      return decidedView(manager, rows, null);
    });
  }

  private async applyAndRebuild(
    manager: EntityManager,
    context: RequestContext,
    approval: {
      rows: UnitPeriodGrain[];
      range: DayRange;
      reason: string | null;
    },
  ): Promise<CadenceRebuildV2View> {
    const { rows, range } = approval;
    await applyApproval(manager, context, rows);
    const rebuilt = await this.rebuild.rebuildDays(manager, {
      ...range,
      onApproved: 'refuse',
      reason: `PLA cadence request ${firstRow(rows).requestId}`,
      actor: actorOf(context),
    });
    await auditCadence(manager, context, rows, {
      step: 'approved',
      reason: approval.reason,
    });
    return {
      fromDate: rebuilt.fromDate,
      toDate: rebuilt.toDate,
      retiredPeriods: rebuilt.retiredPeriods,
      createdPeriods: rebuilt.createdPeriods,
      keptDates: rebuilt.keptDates,
    };
  }

  /**
   * Scope, role, state and author checks under the unit's lock (one decision at a time; none while a queued approval
   * of the request is applied); returns the request's rows as read under the lock.
   */
  private async lockedProposed(
    context: RequestContext,
    manager: EntityManager,
    requestId: string,
  ): Promise<UnitPeriodGrain[]> {
    const found = await this.requestRowsOf(context, manager, requestId);
    const { unitId, tenantId } = firstRow(found);
    await requireUnitRole(manager, context, unitId, LOSS_ACCOUNTING_APPROVERS);
    await lockUnitCadence(manager, tenantId, unitId);
    await assertNoQueuedRebuild(manager, tenantId, requestId);
    const rows = await manager.findBy(UnitPeriodGrain, {
      id: In(found.map((row) => row.id)),
    });
    const state = firstRow(rows).state;
    if (state !== 'proposed') throw invalidTransition(WHAT, state, 'decided');
    assertNotAuthor(firstRow(rows), context.userId, WHAT, context.isSuperAdmin);
    return rows;
  }

  private async requestRowsOf(
    context: RequestContext,
    manager: EntityManager,
    requestId: string,
  ): Promise<UnitPeriodGrain[]> {
    const rows = await scopedQuery(
      manager.getRepository(UnitPeriodGrain),
      'g',
      { context, unitProperty: 'unitId' },
    )
      .andWhere('g.requestId = :requestId', { requestId })
      .getMany();
    if (rows.length === 0) throw notFound('PLA cadence request');
    return rows;
  }

  private async assertReferences(
    manager: EntityManager,
    tenantId: string,
    dto: CreateUnitCadenceV2Dto,
  ): Promise<void> {
    const [unit] = await manager.query<Array<{ id: string }>>(
      `SELECT "id" FROM "units" WHERE "id" = $1 AND "tenant_id" = $2`,
      [dto.unitId, tenantId],
    );
    if (!unit) throw invalidReference('unitId', 'unit');
    if (!dto.reviewItemId) return;
    // P4 4.7: only an open grain item of an event of the unit ("Account this day per day / per shift")
    const [item] = await manager.query<Array<{ id: string }>>(
      `SELECT i."id" FROM "event_review_items" i JOIN "production_events" e ON e."id" = i."event_id"
        WHERE i."id" = $1 AND i."tenant_id" = $2 AND i."kind" = 'declared_grain_mismatch' AND i."state" = 'open'
          AND e."unit_id" = $3`,
      [dto.reviewItemId, tenantId, dto.unitId],
    );
    if (!item) {
      throw invalidReference(
        'reviewItemId',
        'declared_grain_mismatch review item open on the unit',
      );
    }
  }

  private async assertNoOpenRequest(
    manager: EntityManager,
    tenantId: string,
    unitId: string,
  ): Promise<void> {
    const open = await manager.existsBy(UnitPeriodGrain, {
      tenantId,
      unitId,
      state: 'proposed',
    });
    if (!open) return;
    throw new ConflictException({
      code: 'CADENCE_REQUEST_PENDING',
      message: 'the unit has a cadence request waiting for approval',
    });
  }
}

function previewOf(rows: readonly UnitPeriodGrain[]): CadencePreview {
  const preview = firstRow(rows).preview;
  if (!preview) throw new Error('a cadence request has no stored preview');
  return preview;
}

/** The request as decided, read back in the same transaction. */
async function decidedView(
  manager: EntityManager,
  rows: readonly UnitPeriodGrain[],
  rebuild: CadenceRebuildV2View | null,
): Promise<UnitCadenceRequestV2View> {
  const decided = await manager.findBy(UnitPeriodGrain, {
    id: In(rows.map((row) => row.id)),
  });
  return toUnitCadenceRequestView(decided, previewOf(decided), rebuild);
}

/** The job acts as the approver who asked, inside the request's tenant. */
function queuedContext(job: QueuedApproval): RequestContext {
  return {
    ...anonymousContext(`cadence-rebuild:${job.requestId}`),
    userId: job.requestedBy,
    tenantId: job.tenantId,
  };
}
