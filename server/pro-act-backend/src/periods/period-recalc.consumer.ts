import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { InProcessEventBus } from '../common/outbox/in-process-event-bus';
import { InboxService } from '../common/outbox/inbox.service';
import { PublishedMessage } from '../common/outbox/outbox-transport';
import { STARVING_PHYSICAL_TYPES } from '../domain/accounting/flow-supply';
import {
  downstreamUnits,
  recalcEndThroughBuffers,
} from '../plant-model/flow-inputs.loader';
import { isWorkflowOnly } from '../production-event/revisions/event-change.notifier';
import { PLAN_VERSION_APPROVED } from '../plans/plan-events';
import { ActualsJobsService } from './actuals-jobs.service';
import { ProductionPeriod } from './entities/production-period.entity';
import {
  PERIOD_RECALCULATE_REQUESTED,
  RecalculationPayload,
  requestRecalculation,
} from './period-recalc';
import { serviceActor } from '../reconciliation/workflow-recorder';
import { PeriodRebuildService } from './period-rebuild.service';
import { PeriodRestatementPort } from './period-restatement.port';
import { runningProductPeriods } from './running-product-periods';
import { SliceResolverService } from './slice-resolver.service';

const CONSUMER = 'period-actuals';

/** D-P7-8: event kinds whose change can starve downstream units (one list with `UPSTREAM_STOPS_SQL`). */
const STARVES: ReadonlySet<string> = new Set(STARVING_PHYSICAL_TYPES);

/**
 * SME E2 / D-P7-8: a stop or a derate can starve the units downstream of it in the flow map; behind a buffer later
 * stops change too, so the end extends by the buffer horizon. No closure for other kinds.
 */
async function starvedClosure(
  manager: EntityManager,
  input: {
    tenantId: string;
    event: { unit_id: string; physical_type: string };
    from: Date;
    to: Date | null;
  },
): Promise<{ unitIds: string[]; to: Date | null }> {
  if (!STARVES.has(input.event.physical_type))
    return { unitIds: [], to: input.to };
  const unitIds = await downstreamUnits(manager, {
    tenantId: input.tenantId,
    unitId: input.event.unit_id,
    from: input.from,
    to: input.to,
  });
  const to = await recalcEndThroughBuffers(manager, {
    tenantId: input.tenantId,
    unitIds,
    to: input.to,
  });
  return { unitIds, to };
}

/** Event types whose change recalculates a period: output (actuals) and loss explanations (2.5 ledgers). */
const RECALCULATING_TYPES = new Set([
  'production_output',
  'downtime',
  'slowdown',
  'quality_loss',
  'production_loss',
  'grade_transition',
]);

/**
 * Recalculation triggers of plan 2.4 step 5, consumed once each through the inbox (`runOnce`):
 * - a grade transition first re-resolves the slices of the open periods its product carries into (5.3b, P03);
 * - `EventChanged` / `EventRetracted` of a production output event → `PeriodRecalculateRequested` for its
 *   unit and affected interval; of a downtime / slowdown / quality event (loss explanation) → the same
 *   request, so the 2.5 calculation run re-derives the ledgers while the actuals run is reused (its input
 *   hash is unchanged, T44); workflow-only changes (verification labels) are skipped;
 * - `PlanVersionApproved` in the accounting-baseline scenario → slices of the unit's not-reconciled
 *   periods in the version window are re-resolved and changed periods recalculated; reconciled periods
 *   are handed to the 2.8 workflow (`PeriodRestatementPort`), which opens `period_change_proposals`;
 * - `PeriodRecalculateRequested` → one queued recompute job per overlapping period; a calendar republish with
 *   `regenerateFrom` first rebuilds each unit's periods from that date (P4 4.5, approved days kept).
 */
@Injectable()
export class PeriodRecalcConsumer implements OnModuleInit {
  private readonly logger = new Logger(PeriodRecalcConsumer.name);

  constructor(
    private readonly bus: InProcessEventBus,
    private readonly inbox: InboxService,
    private readonly jobs: ActualsJobsService,
    private readonly slices: SliceResolverService,
    private readonly restatement: PeriodRestatementPort,
    private readonly rebuild: PeriodRebuildService,
  ) {}

  onModuleInit(): void {
    for (const type of ['EventChanged', 'EventRetracted']) {
      this.bus.subscribe(type, (message) =>
        this.once(message, (m) => this.onEvent(m, message)),
      );
    }
    this.bus.subscribe(PLAN_VERSION_APPROVED, (message) =>
      this.once(message, (m) => this.onPlanApproved(m, message)),
    );
    this.bus.subscribe(PERIOD_RECALCULATE_REQUESTED, (message) =>
      this.once(message, (m) => this.onRecalculate(m, message)),
    );
  }

  private async once(
    message: PublishedMessage,
    work: (manager: EntityManager) => Promise<void>,
  ): Promise<void> {
    await this.inbox.runOnce(
      {
        key: `${CONSUMER}:${message.id}`,
        tenantId: message.tenantId,
        consumer: CONSUMER,
        type: message.type,
      },
      work,
    );
  }

  private async onEvent(
    manager: EntityManager,
    message: PublishedMessage,
  ): Promise<void> {
    // SME D13 verification labels change no quantity, timing or coding: nothing to recalculate
    if (isWorkflowOnly(message.payload)) return;
    const rows: Array<{ unit_id: string; physical_type: string }> =
      await manager.query(
        `SELECT "unit_id", "physical_type" FROM "production_events" WHERE "id" = $1`,
        [message.aggregateId],
      );
    const event = rows[0];
    if (!event || !RECALCULATING_TYPES.has(event.physical_type)) return;
    const output = event.physical_type === 'production_output';
    const payload = message.payload as {
      affectedFrom?: string;
      affectedTo?: string | null;
    };
    if (!payload.affectedFrom) return;
    const from = new Date(payload.affectedFrom);
    const to = payload.affectedTo ? new Date(payload.affectedTo) : null;
    if (event.physical_type === 'grade_transition') {
      await this.resolveRunningProduct(manager, message, event.unit_id, from);
    }
    const closure = await starvedClosure(manager, {
      tenantId: message.tenantId,
      event,
      from,
      to,
    });
    await requestRecalculation(manager, {
      tenantId: message.tenantId,
      unitIds: [event.unit_id, ...closure.unitIds],
      from,
      to: closure.to,
      reason: `${output ? 'output' : 'loss'}_event_${
        message.type === 'EventRetracted' ? 'retracted' : 'changed'
      }`,
      scopeUnitIds: null,
      requestedBy: null,
    });
  }

  /** 5.3b (P03): a grade transition re-resolves the slices of the periods it can give a running product. */
  private async resolveRunningProduct(
    manager: EntityManager,
    message: PublishedMessage,
    unitId: string,
    from: Date,
  ): Promise<void> {
    const periods = await runningProductPeriods(manager, {
      tenantId: message.tenantId,
      unitId,
      from,
    });
    const changed = await this.slices.resolve(manager, periods, {
      skipUncovered: true,
    });
    if (changed.length === 0) return;
    await this.jobs.enqueueIds(
      manager,
      message.tenantId,
      changed,
      'running_product_changed',
    );
  }

  private async onPlanApproved(
    manager: EntityManager,
    message: PublishedMessage,
  ): Promise<void> {
    const baseline = baselineOf(message);
    if (!baseline) return;
    const open = await periodsIn(manager, baseline, false);
    const changed = await this.slices.resolve(manager, open, {
      skipUncovered: true,
    });
    if (changed.length > 0) {
      await this.jobs.enqueueIds(
        manager,
        message.tenantId,
        changed,
        'plan_baseline_changed',
      );
    }
    const reconciled = await periodsIn(manager, baseline, true);
    if (!baseline.restatementRequired || reconciled.length === 0) return;
    const restate = this.restatement.registered;
    if (!restate) {
      this.logger.warn(
        `Plan version ${message.aggregateId} superseded a baseline used by ${reconciled.length} reconciled period(s); no workflow is loaded to propose restatements`,
      );
      return;
    }
    await restate(manager, {
      planVersionId: message.aggregateId,
      periods: reconciled,
    });
  }

  private async onRecalculate(
    manager: EntityManager,
    message: PublishedMessage,
  ): Promise<void> {
    const payload = message.payload as unknown as RecalculationPayload;
    await this.rebuildRegenerated(manager, message.tenantId, payload);
    await this.jobs.enqueue(manager, {
      tenantId: message.tenantId,
      unitIds: payload.unitIds,
      from: new Date(payload.from),
      to: payload.to ? new Date(payload.to) : null,
      trigger: payload.reason,
      scopeUnitIds: payload.scopeUnitIds,
      requestedBy: payload.requestedBy,
    });
  }

  /** A calendar republish that regenerated instances from a date rebuilds each unit's periods from it (A18). */
  private async rebuildRegenerated(
    manager: EntityManager,
    tenantId: string,
    payload: RecalculationPayload,
  ): Promise<void> {
    const fromDate = payload.regenerateFrom;
    if (payload.reason !== 'calendar_republished' || !fromDate) return;
    for (const unitId of payload.unitIds ?? []) {
      await this.rebuild.rebuildDays(manager, {
        tenantId,
        unitId,
        fromDate,
        toDate: null,
        onApproved: 'skip',
        reason: `calendar republished from ${fromDate}`,
        actor: serviceActor(CONSUMER),
      });
    }
  }
}

interface BaselineChange {
  tenantId: string;
  unitId: string;
  from: Date;
  to: Date;
  restatementRequired: boolean;
}

/** The unit and window of a `PlanVersionApproved` in the accounting-baseline scenario, else null. */
function baselineOf(message: PublishedMessage): BaselineChange | null {
  const payload = message.payload as {
    isAccountingBaseline?: boolean;
    unitId?: string;
    validFrom?: string;
    validTo?: string;
    restatementRequired?: boolean;
  };
  const { unitId, validFrom, validTo } = payload;
  if (!payload.isAccountingBaseline || !unitId || !validFrom || !validTo) {
    return null;
  }
  return {
    tenantId: message.tenantId,
    unitId,
    from: new Date(validFrom),
    to: new Date(validTo),
    restatementRequired: payload.restatementRequired === true,
  };
}

function periodsIn(
  manager: EntityManager,
  change: BaselineChange,
  reconciled: boolean,
): Promise<ProductionPeriod[]> {
  return manager
    .getRepository(ProductionPeriod)
    .createQueryBuilder('p')
    .where('p.tenantId = :tenantId AND p.unitId = :unitId', {
      tenantId: change.tenantId,
      unitId: change.unitId,
    })
    .andWhere('p.utcStart < :to AND p.utcEnd > :from', {
      from: change.from,
      to: change.to,
    })
    .andWhere(
      reconciled
        ? `p.stateReadiness = 'reconciled'`
        : `p.stateReadiness <> 'reconciled'`,
    )
    .getMany();
}
