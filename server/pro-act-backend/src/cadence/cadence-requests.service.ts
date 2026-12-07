import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { EntityManager, In, Repository } from 'typeorm';
import { requireUnitRole } from '../auth/roles/require-unit-role';
import { appendAudit } from '../common/audit/audit-trail';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { scopedQuery } from '../common/query/scoped-query';
import {
  CadenceRuleError,
  rebuildRange,
  RequestedRow,
  requestRows,
} from '../domain/cadence/unit-cadence';
import type { DayRange } from '../periods/day-blockers';
import {
  assertNotAuthor,
  invalidReference,
  invalidTransition,
  notFound,
} from '../profiles/profile-errors';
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
  toUnitCadenceRequestView,
  UnitCadenceRequestV2View,
  UnitPeriodGrainV2View,
} from '../v2/cadence/unit-period-grains-v2.view';
import {
  assertDayNeedsDeclared,
  assertNoApprovedDay,
  assertRangeSize,
} from './cadence-guards';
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

const asUnprocessable = (error: unknown): never => {
  if (error instanceof CadenceRuleError) {
    throw new UnprocessableEntityException({
      code: error.code,
      message: error.message,
    });
  }
  throw error;
};

/**
 * Two-person PLA cadence requests (P4 4.2a, D-P4-2): a loss accounting writer on the unit requests shift or
 * production-day periods from a date (with an until date, a return row restores the grain in force there); another
 * loss accounting approver approves or rejects the whole request, never its author unless a SuperAdmin. Under the
 * unit's lock, the request and the approval run the guards in order: an open request of the unit (409
 * CADENCE_REQUEST_PENDING), the timeline rules (422 CADENCE_*), the range size (422 WINDOW_TOO_LARGE), the declared
 * basis of a day row (422 DAY_CADENCE_NEEDS_DECLARED) and approved days (422 CADENCE_DAY_APPROVED). Approval does not
 * rebuild periods yet (Task 4.5).
 */
@Injectable()
export class CadenceRequestsService {
  private readonly manager: EntityManager;

  constructor(
    @InjectRepository(UnitPeriodGrain)
    readonly rows: Repository<UnitPeriodGrain>,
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
      await audit(manager, context, rows, 'approved', reason ?? null);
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
    });
  }

  /** Scope, state and author checks under the unit's lock, then the decision; returns the request as decided. */
  private decide(
    context: RequestContext,
    requestId: string,
    apply: (manager: EntityManager, rows: UnitPeriodGrain[]) => Promise<void>,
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
      await apply(manager, rows);
      const decided = await manager.findBy(UnitPeriodGrain, {
        id: In(rows.map((row) => row.id)),
      });
      return toUnitCadenceRequestView(decided, previewOf(decided));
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
    const [item] = await manager.query<Array<{ id: string }>>(
      `SELECT "id" FROM "event_review_items" WHERE "id" = $1 AND "tenant_id" = $2`,
      [dto.reviewItemId, tenantId],
    );
    if (!item) throw invalidReference('reviewItemId', 'review item');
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

interface RequestPlan {
  rows: RequestedRow[];
  range: DayRange;
}

/** The rows the request adds and the dates it rebuilds, against the unit's approved timeline (422 CADENCE_*). */
async function planRequest(
  manager: EntityManager,
  tenantId: string,
  dto: CreateUnitCadenceV2Dto,
): Promise<RequestPlan> {
  const input = { ...dto, untilDate: dto.untilDate ?? null };
  const approved = await loadCadenceRows(manager, {
    tenantId,
    unitIds: [dto.unitId],
  });
  try {
    const rows = requestRows(input, approved);
    const range = {
      tenantId,
      unitId: dto.unitId,
      ...rebuildRange(input, approved),
    };
    return { rows, range };
  } catch (error: unknown) {
    return asUnprocessable(error);
  }
}

/** One proposed row per planned row under a new request id; the preview goes on the first. */
function insertRequest(
  manager: EntityManager,
  context: RequestContext,
  request: {
    dto: CreateUnitCadenceV2Dto;
    rows: RequestedRow[];
    preview: CadencePreview;
  },
): Promise<UnitPeriodGrain[]> {
  const { dto, rows, preview } = request;
  const requestId = randomUUID();
  return manager.save(
    rows.map((row, index) =>
      manager.create(UnitPeriodGrain, {
        tenantId: requireTenantId(context),
        unitId: dto.unitId,
        fromDate: row.fromDate,
        grain: row.grain,
        reason: dto.reason.trim(),
        requestId,
        untilDate: dto.untilDate ?? null,
        state: 'proposed',
        reviewItemId: dto.reviewItemId ?? null,
        preview: index === 0 ? preview : null,
        createdBy: context.userId,
        updatedBy: context.userId,
      }),
    ),
  );
}

/** The guards after the open-request and timeline checks: range size, declared basis of a day row, approved days. */
async function runGuards(
  manager: EntityManager,
  range: DayRange,
  grain: UnitPeriodGrain['grain'],
): Promise<void> {
  await assertRangeSize(manager, range);
  if (grain === 'day') await assertDayNeedsDeclared(manager, range);
  await assertNoApprovedDay(manager, range);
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
