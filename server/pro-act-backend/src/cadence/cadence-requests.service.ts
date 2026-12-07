import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { requireUnitRole } from '../auth/roles/require-unit-role';
import { appendAudit } from '../common/audit/audit-trail';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { scopedQuery } from '../common/query/scoped-query';
import { rebuildRange } from '../domain/cadence/unit-cadence';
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
import { ListResponse } from '../v2/common/response';
import {
  CadenceRebuildV2View,
  toUnitCadenceRequestView,
  UnitCadenceRequestV2View,
  UnitPeriodGrainV2View,
} from '../v2/cadence/unit-period-grains-v2.view';
import { insertRequest, planRequest, runGuards } from './cadence-request-plan';
import { cadencePreview } from './cadence-preview';
import {
  CadencePreview,
  UnitPeriodGrain,
} from './entities/unit-period-grain.entity';
import { listCadenceRows } from './unit-cadence-list';
import { loadCadenceRows } from './unit-cadence.loader';

const WHAT = 'PLA cadence';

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
 * rebuilds the unit's periods over the request's dates (Task 4.5, `PeriodRebuildService`, refusing a blocked date).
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
      await audit(manager, context, saved, 'requested', null);
      return toUnitCadenceRequestView(saved, preview);
    });
  }

  approve(
    context: RequestContext,
    requestId: string,
    reason?: string,
  ): Promise<UnitCadenceRequestV2View> {
    return this.decide(context, requestId, async (manager, rows) => {
      const first = firstRow(rows);
      const range: DayRange = {
        tenantId: first.tenantId,
        unitId: first.unitId,
        ...rebuildRange(
          first,
          await loadCadenceRows(manager, {
            tenantId: first.tenantId,
            unitIds: [first.unitId],
          }),
        ),
      };
      await runGuards(manager, range, first.grain);
      await this.applyApproval(manager, context, rows);
      const rebuilt = await this.rebuild.rebuildDays(manager, {
        ...range,
        onApproved: 'refuse',
        reason: `PLA cadence request ${first.requestId}`,
        actor: actorOf(context),
      });
      await audit(manager, context, rows, 'approved', reason ?? null);
      return {
        fromDate: rebuilt.fromDate,
        toDate: rebuilt.toDate,
        retiredPeriods: rebuilt.retiredPeriods,
        createdPeriods: rebuilt.createdPeriods,
        keptDates: rebuilt.keptDates,
      };
    });
  }

  reject(
    context: RequestContext,
    requestId: string,
    reason: string,
  ): Promise<UnitCadenceRequestV2View> {
    return this.decide(context, requestId, async (manager, rows) => {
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
      await audit(manager, context, rows, 'rejected', reason);
      return null;
    });
  }

  /** Scope, state and author checks under the unit's lock, then the decision; returns the request as decided. */
  private decide(
    context: RequestContext,
    requestId: string,
    apply: (
      manager: EntityManager,
      rows: UnitPeriodGrain[],
    ) => Promise<CadenceRebuildV2View | null>,
  ): Promise<UnitCadenceRequestV2View> {
    return this.manager.transaction(async (manager) => {
      const found = await this.requestRowsOf(context, manager, requestId);
      const unitId = firstRow(found).unitId;
      await requireUnitRole(
        manager,
        context,
        unitId,
        LOSS_ACCOUNTING_APPROVERS,
      );
      await lockUnitCadence(manager, firstRow(found).tenantId, unitId);
      const rows = await manager.findBy(UnitPeriodGrain, {
        id: In(found.map((row) => row.id)),
      });
      const state = firstRow(rows).state;
      if (state !== 'proposed') throw invalidTransition(WHAT, state, 'decided');
      assertNotAuthor(
        firstRow(rows),
        context.userId,
        WHAT,
        context.isSuperAdmin,
      );
      const rebuild = await apply(manager, rows);
      const decided = await manager.findBy(UnitPeriodGrain, {
        id: In(rows.map((row) => row.id)),
      });
      return toUnitCadenceRequestView(decided, previewOf(decided), rebuild);
    });
  }

  /** Each row becomes approved; an older approved row of its unit and date is superseded by it. */
  private async applyApproval(
    manager: EntityManager,
    context: RequestContext,
    rows: readonly UnitPeriodGrain[],
  ): Promise<void> {
    const now = new Date();
    for (const row of rows) {
      await manager.query(
        `UPDATE "unit_period_grains" SET "state" = 'superseded', "superseded_by_id" = $4, "updated_by" = $5,
                "updated_at" = now(), "row_version" = "row_version" + 1
          WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "from_date" = $3::date AND "state" = 'approved'`,
        [row.tenantId, row.unitId, row.fromDate, row.id, context.userId],
      );
      await manager.update(UnitPeriodGrain, row.id, {
        state: 'approved',
        approvedBy: context.userId,
        approvedAt: now,
        updatedBy: context.userId,
      });
    }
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

/** A request's first row: its own date (a return row starts on the until date). */
function firstRow(rows: readonly UnitPeriodGrain[]): UnitPeriodGrain {
  return [...rows].sort((a, b) => a.fromDate.localeCompare(b.fromDate))[0];
}

function previewOf(rows: readonly UnitPeriodGrain[]): CadencePreview {
  const preview = firstRow(rows).preview;
  if (!preview) throw new Error('a cadence request has no stored preview');
  return preview;
}

async function audit(
  manager: EntityManager,
  context: RequestContext,
  rows: readonly UnitPeriodGrain[],
  step: 'requested' | 'approved' | 'rejected',
  reason: string | null,
): Promise<void> {
  const first = firstRow(rows);
  await appendAudit(manager, [
    {
      tenantId: first.tenantId,
      actorId: context.userId,
      action: `unit_cadence.${step}`,
      entityType: 'unit_period_grain',
      entityId: first.requestId,
      reason: reason?.trim() || null,
      correlationId: context.correlationId || null,
      detail: {
        unitId: first.unitId,
        rows: rows.map((row) => ({ fromDate: row.fromDate, grain: row.grain })),
        untilDate: first.untilDate,
      },
    },
  ]);
}
