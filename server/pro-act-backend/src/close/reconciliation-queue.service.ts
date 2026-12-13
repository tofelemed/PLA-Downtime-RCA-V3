import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { satisfiesRole } from '../auth/roles/role-model';
import {
  asPlantClockUnprocessable,
  loadPlantClock,
} from '../calendar/plant-clock.service';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { restrictedUnitIds } from '../common/query/scoped-query';
import { addDays } from '../domain/calendar/wall-clock';
import { ReconciliationSlaPolicy } from '../domain/close/sla-policy';
import { PlantClock } from '../domain/time/plant-clock';
import { CursorCodec, invalidCursor } from '../v2/common/cursor-codec';
import { PERIOD_WRITERS, REVISION_APPROVERS } from '../v2/periods/period-roles';
import { closeCoveredSql } from './plan-coverage-sql';
import { periodPlanIdSql } from './period-plan-sql';
import { slaPeriodsCte, SqlParams } from './sla-sql';
import { WorkflowPoliciesService } from './workflow-policies.service';

/** How far back the queue looks (operational dates); older open periods show in the status report. */
export const QUEUE_WINDOW_DAYS = 62;

/**
 * First operational date of the queue window at `asOf`: `QUEUE_WINDOW_DAYS` before the plant production day
 * of `asOf` (Task 1.7, T14: not the UTC date). Throws NO_PUBLISHED_CALENDAR without a published calendar.
 */
export function queueWindowStart(clock: PlantClock, asOf: Date): string {
  return addDays(clock.operationalDateAt(asOf), -QUEUE_WINDOW_DAYS);
}

/**
 * What a queue row asks of the caller. `recompute` (owner, 13 Dec 2026, P02 D11 follow-up): a stale submission for a
 * period writer the review does not reach — the submitter or a writer who cannot approve — so they can recompute it.
 */
export type QueueTask = 'prepare' | 'review' | 'recompute' | 'escalated';

export interface QueueRow {
  id: string;
  unit_id: string;
  unit_name: string | null;
  /** the period's own plan (`periodPlanIdSql`); null without one: its page is `/periods/:periodId` */
  plan_id: string | null;
  local_date: string;
  shift_name: string | null;
  utc_start: Date;
  utc_end: Date;
  workflow: string;
  revision: number | null;
  task: QueueTask;
  due: Date;
  overdue: boolean;
  escalation_level: number;
  on_hold: boolean;
  rejections: number;
  rejection_escalated: boolean;
}

export interface QueuePage {
  rows: QueueRow[];
  nextCursor: string | null;
  policy: ReconciliationSlaPolicy;
  asOf: Date;
}

/** What the caller's roles let them act on (SME R3 / R6). */
interface QueueRoles {
  prepare: boolean;
  review: boolean;
  /** lowest escalation level whose role the caller holds; null = none */
  escalationFrom: number | null;
  rejections: boolean;
}

function rolesOf(
  context: RequestContext,
  policy: ReconciliationSlaPolicy,
): QueueRoles {
  const holds = (role: string) => satisfiesRole(context.roles, role);
  const level = policy.escalations.findIndex((step) => holds(step.role));
  return {
    prepare: PERIOD_WRITERS.some(holds),
    review: REVISION_APPROVERS.some(holds),
    escalationFrom: level >= 0 ? level + 1 : null,
    rejections: holds(policy.rejectionEscalationRole),
  };
}

const iso = (value: Date | string) => new Date(value).toISOString();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * "My queue" (SME R3 / R6): the ended, not approved periods of the last `QUEUE_WINDOW_DAYS` the caller can
 * act on — to prepare (draft or never reconciled), to review (submitted by someone else), to recompute (a stale
 * submission, for a period writer the review does not reach: the submitter included), or escalated to
 * one of their roles — earliest due first; periods no approved plan or declared run covers wait instead
 * (owner decision 2026-10-19, D21, D31) (keyset on due time and id), with the SLA columns computed in SQL. Each row
 * carries the period's own plan, null without one (its page is `/periods/:periodId`, owner 8 Dec 2026).
 */
@Injectable()
export class ReconciliationQueueService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly policies: WorkflowPoliciesService,
  ) {}

  async page(
    context: RequestContext,
    query: { cursor?: string; limit: number },
  ): Promise<QueuePage> {
    const tenantId = requireTenantId(context);
    const asOf = new Date();
    const { policy, since } = await this.windowOf(tenantId, asOf);
    const params = new SqlParams();
    const cte = slaPeriodsCte(params, {
      where: this.scopeWhere(params, context, tenantId, since),
      asOf,
      policy,
    });
    const task = this.taskSql(params, rolesOf(context, policy), context);
    const after = this.afterSql(params, query.cursor);
    const asOfParam = params.add(asOf);
    const rows: QueueRow[] = await this.dataSource.query(
      `${cte}, t AS (SELECT s.*, ${task} AS "task" FROM s
                      WHERE s."workflow" <> 'approved' AND s."day_end" <= ${asOfParam}::timestamptz)
       SELECT t.*, u."name" AS "unit_name", ${periodPlanIdSql('t')} AS "plan_id",
              to_char(t."local_date", 'YYYY-MM-DD') AS "local_date"
         FROM t LEFT JOIN "units" u ON u."id" = t."unit_id"
        WHERE t."task" IS NOT NULL ${after}
        ORDER BY t."due" ASC, t."id" ASC LIMIT ${query.limit + 1}`,
      params.values,
    );
    const page = rows.slice(0, query.limit);
    const last = page[page.length - 1];
    return {
      rows: page,
      nextCursor:
        rows.length > query.limit && last
          ? CursorCodec.encode({ sortValue: iso(last.due), id: last.id })
          : null,
      policy,
      asOf,
    };
  }

  /**
   * The SLA policy in force and the first operational date of the queue window. A plant without a zone or a
   * published calendar is 422 PLANT_TIMEZONE_MISSING / NO_PUBLISHED_CALENDAR (no production day to count from).
   */
  private async windowOf(
    tenantId: string,
    asOf: Date,
  ): Promise<{ policy: ReconciliationSlaPolicy; since: string }> {
    const manager = this.dataSource.manager;
    const { policy } = await this.policies.sla(manager, tenantId, asOf);
    const since = await asPlantClockUnprocessable(async () =>
      queueWindowStart(await loadPlantClock(manager, tenantId), asOf),
    );
    return { policy, since };
  }

  private scopeWhere(
    params: SqlParams,
    context: RequestContext,
    tenantId: string,
    since: string,
  ): string {
    const tenant = params.add(tenantId);
    const from = params.add(since);
    const units = restrictedUnitIds(context, tenantId);
    const unitFilter = units
      ? ` AND p."unit_id" = ANY(${params.add(units)}::uuid[])`
      : '';
    return `p."tenant_id" = ${tenant} AND p."local_date" >= ${from}::date${unitFilter}
            AND NOT (p."is_excluded" AND r."id" IS NULL) AND ${closeCoveredSql('p')}`;
  }

  /**
   * The row's task for the caller, first match wins; only the branches the caller's roles allow are written (no
   * branch: NULL, nothing listed). Escalations first; a reviewer reviews what someone else submitted (a stale one too:
   * the page says it waits for recompute); a period writer recomputes a stale submission the review branch did not
   * take — their own included (separation of duties: recomputing is a writer action, approving never the submitter's)
   * — and prepares a draft or a period never reconciled.
   */
  private taskSql(
    params: SqlParams,
    roles: QueueRoles,
    context: RequestContext,
  ): string {
    const branches: string[] = [];
    if (roles.escalationFrom !== null) {
      const level = params.add(roles.escalationFrom);
      branches.push(
        `WHEN s."escalation_level" >= ${level}::int THEN 'escalated'`,
      );
    }
    if (roles.rejections) {
      branches.push(`WHEN s."rejection_escalated" THEN 'escalated'`);
    }
    if (roles.review) {
      const user = params.add(context.userId);
      branches.push(`WHEN s."workflow" IN ('in_review', 'stale')
           AND s."submitted_by" IS DISTINCT FROM ${user}::uuid THEN 'review'`);
    }
    if (roles.prepare) {
      branches.push(`WHEN s."workflow" = 'stale' THEN 'recompute'`);
      branches.push(`WHEN s."workflow" IN ('none', 'draft') THEN 'prepare'`);
    }
    return branches.length > 0
      ? `CASE ${branches.join('\n      ')} END`
      : 'NULL::text';
  }

  private afterSql(params: SqlParams, cursor: string | undefined): string {
    if (!cursor) return '';
    const decoded = CursorCodec.decode(cursor);
    const valid =
      typeof decoded.sortValue === 'string' &&
      !Number.isNaN(Date.parse(decoded.sortValue)) &&
      UUID.test(decoded.id);
    if (!valid) throw invalidCursor();
    const due = params.add(decoded.sortValue);
    const id = params.add(decoded.id);
    return `AND (t."due", t."id") > (${due}::timestamptz, ${id}::uuid)`;
  }
}
