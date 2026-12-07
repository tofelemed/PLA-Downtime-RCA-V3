import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import {
  applyCodeDefaults,
  ClassificationBasis,
} from '../../code-library/classification-basis';
import { CodeDefaultsService } from '../../code-library/code-defaults.service';
import { EventClassification } from '../../domain/events/event-classification';
import { CreateProductionEventDto } from '../../production-event/dto/create-production-event.dto';
import { prepareCreate } from '../../production-event/event-write-model';
import { ProductionEvent } from '../../production-event/production-event.entity';
import { ProductionEventService } from '../../production-event/production-event.service';
import { EventFacts } from '../../production-event/revisions/event-facts';
import { EventRevisionService } from '../../production-event/revisions/event-revision.service';
import { CONNECTOR_ACTOR } from '../../production-event/revisions/revision-actor';
import { ProductionPlan } from '../../production-plan/production-plan.entity';
import { RuleClassificationService } from '../../rules/rule-classification.service';
import {
  ActiveCodingRule,
  filledClassification,
  fillOpenAxes,
  openAxesOf,
  withRuleBasis,
} from '../../rules/rule-defaults';
import { reviewDeclaredDay, reviewStatedDate } from './gateway-day-review';
import { sourceCodingOf, sourceRecodingOf } from './source-coding';
import {
  DeclaredDay,
  RetractedBy,
  SourceEventContext,
  SourceEventRef,
  SourceEventVersion,
  sourceColumnsOf,
  SourceIdentity,
  StoredSourceEvent,
} from './source-event';

/** The identity columns of a new gateway event, written in its insert (a crash cannot leave it without them). */
function identityColumns(
  identity: SourceIdentity | null,
): Record<string, unknown> {
  if (!identity) return {};
  return {
    sourceConnectionId: identity.connectionId,
    sourceEventRevision: identity.revision,
    sourceContentHash: identity.contentHash,
  };
}

/**
 * Source event → production event, whatever the connector (PI frame, MQTT message): a known event gets a
 * source revision (PI codes are taken on create only, plan 1.2; a gateway revision re-codes coding the source itself
 * set, N1; a different resolved reason against a person's coding opens a review item, F2); a new one is created as
 * the connector with the code-rule classification defaults and then the active `coding_default` rules (plan 3.8). Gateway events carry their source identity (connection,
 * `event_revision`, content hash; P3-2), which the gateway handlers' revision guard reads back.
 */
@Injectable()
export class EventIngestService {
  /** Active rules per source event context: loaded once per PI pull (or MQTT message), never per event. */
  private readonly batchRules = new WeakMap<
    SourceEventContext,
    Promise<ActiveCodingRule[]>
  >();

  constructor(
    @InjectRepository(ProductionEvent)
    private readonly events: Repository<ProductionEvent>,
    @InjectRepository(ProductionPlan)
    private readonly plans: Repository<ProductionPlan>,
    private readonly lifecycle: ProductionEventService,
    private readonly revisions: EventRevisionService,
    private readonly codeDefaults: CodeDefaultsService,
    private readonly ruleDefaults: RuleClassificationService,
  ) {}

  /**
   * The event is looked up through `findSourceEvent`, the lookup the revision guard uses (a tenant-wide lookup
   * would write connection B's message onto connection A's event, I03). A gateway identity goes into the insert
   * of a new event, and is recorded after the source revision of a known one.
   */
  async storeEvent(
    context: SourceEventContext,
    dto: Record<string, unknown>,
    facts: EventFacts,
    version: SourceEventVersion,
  ): Promise<StoredSourceEvent> {
    const existing = await this.findSourceEvent(context, String(dto.eventId));
    if (existing) {
      return this.reviseEvent(context, existing.id, { dto, facts }, version);
    }
    const classified = await this.withRuleDefaults(
      context,
      await this.withCodeDefaults(context.tenantId, dto),
    );
    const created = await this.lifecycle.create(
      {
        ...classified,
        ...identityColumns(version.identity),
      } as unknown as CreateProductionEventDto,
      CONNECTOR_ACTOR,
      facts,
    );
    return { outcome: 'created', eventId: created.id };
  }

  /**
   * The event of a source id: by connection for a gateway message (`(tenant_id, source_connection_id, event_id)`,
   * so two sites never collide, 06 §4.3); tenant-wide for PI and the legacy MQTT kinds, as before. The oldest
   * first when several match.
   */
  async findSourceEvent(
    context: SourceEventContext,
    eventId: string,
  ): Promise<SourceEventRef | null> {
    const where: FindOptionsWhere<ProductionEvent> = {
      tenantId: context.tenantId,
      eventId,
    };
    if (context.sourceSystem === 'MQTT' && context.connectionId) {
      where.sourceConnectionId = context.connectionId;
    }
    const row = await this.events.findOne({
      where,
      select: {
        id: true,
        sourceEventRevision: true,
        sourceContentHash: true,
        retractedAt: true,
      },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    if (!row) return null;
    const ref: SourceEventRef = {
      id: row.id,
      sourceEventRevision: row.sourceEventRevision ?? null,
      sourceContentHash: row.sourceContentHash ?? null,
      retracted: row.retractedAt != null,
    };
    if (ref.retracted) ref.retractedBy = await this.retractedBy(row.id);
    return ref;
  }

  /** The actor of the event's latest retraction revision: the connector is the source, anyone else a person. */
  private async retractedBy(eventId: string): Promise<RetractedBy> {
    const rows: { actor_kind: string }[] = await this.events.query(
      `SELECT "actor_kind" FROM "event_revisions"
        WHERE "event_id" = $1 AND "kind" = 'retraction'
        ORDER BY "revision" DESC LIMIT 1`,
      [eventId],
    );
    return rows[0]?.actor_kind === 'connector' ? 'source' : 'person';
  }

  /**
   * Records the gateway identity of the version just applied, after a source revision or a retraction. A
   * redelivery repeats it, so a crash in between heals; it never lowers a stored revision. A raw UPDATE: the
   * identity is intake bookkeeping, so `row_version` (the client's ETag) does not move.
   */
  async markSourceIdentity(
    eventId: string,
    identity: SourceIdentity,
  ): Promise<void> {
    await this.events.query(
      `UPDATE "production_events"
          SET "source_connection_id" = $2, "source_event_revision" = $3, "source_content_hash" = $4
        WHERE "id" = $1 AND ("source_event_revision" IS NULL OR "source_event_revision" <= $3)`,
      [eventId, identity.connectionId, identity.revision, identity.contentHash],
    );
  }

  /**
   * The production date and shift a declared gateway loss states, on its row (`production_events.id`, never the
   * source `event_id`). Its own statement after the event's write (ruling pf 4.1: `storeEvent` commits its own
   * transactions); every delivery repeats it, so a crash in between heals. The day trigger keeps these values.
   */
  async setDeclaredDay(rowId: string, day: DeclaredDay): Promise<void> {
    await this.events.query(
      `UPDATE "production_events" SET "production_date" = $2, "shift_name" = $3 WHERE "id" = $1`,
      [rowId, day.productionDate, day.shiftName],
    );
  }

  /** The day findings of a declared gateway loss after `setDeclaredDay` (P4 4.7). */
  async reviewDeclaredDay(rowId: string): Promise<void> {
    await this.events.manager.transaction((manager) =>
      reviewDeclaredDay(manager, rowId),
    );
  }

  /** A gateway stop's stated production date against the plant's (P4 4.7, `production_date_mismatch`). */
  async reviewStatedDate(rowId: string, statedDate: string): Promise<void> {
    await this.events.manager.transaction((manager) =>
      reviewStatedDate(manager, rowId, statedDate),
    );
  }

  /** The source withdrew the event (gateway `CANCELLED`): tombstoned as the connector; people's coding stays in the history. */
  async retractEvent(
    eventId: string,
    reason: string,
    sourceRevision: string,
  ): Promise<void> {
    await this.revisions.retract(
      eventId,
      CONNECTOR_ACTOR,
      reason,
      sourceRevision,
    );
  }

  /** The plan in force for a loss or output event of the unit at its start (none for other event types). */
  async planIdFor(
    tenantId: string,
    unitId: string,
    eventType: string,
    start: Date,
  ): Promise<string | undefined> {
    if (eventType !== 'ProductionLoss' && eventType !== 'ProductionOutput') {
      return undefined;
    }
    const plan = await this.plans
      .createQueryBuilder('plan')
      .select(['plan.id'])
      .where('plan.unitId = :unitId AND plan.tenantId = :tenantId', {
        unitId,
        tenantId,
      })
      .andWhere('plan.startDate <= :at AND plan.endDate >= :at', {
        at: start,
      })
      .orderBy('plan.startDate', 'DESC')
      .getOne();
    return plan?.id;
  }

  /**
   * A source revision of a known event, then the gateway identity of the version (none for PI and legacy). A gateway
   * delivery hands its coding along (owner decision N1): the revision applies it while the event's coding is the
   * source's own or nobody has coded it; PI keeps codes taken on create only (F2).
   */
  private async reviseEvent(
    context: SourceEventContext,
    eventId: string,
    delivered: { dto: Record<string, unknown>; facts: EventFacts },
    version: SourceEventVersion,
  ): Promise<StoredSourceEvent> {
    const { dto, facts } = delivered;
    const sourceCoding = sourceCodingOf(dto, facts.reason);
    if (version.identity) {
      sourceCoding.recoding = sourceRecodingOf(
        await this.withCodeDefaults(context.tenantId, dto),
        facts,
      );
    }
    const outcome = await this.revisions.applySourceRevision(
      eventId,
      { ...sourceColumnsOf(dto), ...facts },
      {
        actorKind: 'connector',
        sourceRevision: version.sourceRevision ?? version.end?.toISOString(),
        sourceCoding,
      },
      () => this.rulesFor(context),
    );
    if (version.identity) {
      await this.markSourceIdentity(eventId, version.identity);
    }
    return {
      outcome: outcome === 'revised' ? 'updated' : 'unchanged',
      eventId,
    };
  }

  /**
   * Classification defaults of the resolved reason code (rule in force at the event start). They win over the
   * axes the source stated (a gateway stop's `schedule_class`); axes without a default keep the stated value.
   */
  private async withCodeDefaults(
    tenantId: string,
    dto: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    if (typeof dto.reasonCodeId !== 'string') return dto;
    const defaults = await this.codeDefaults.defaultsFor(
      tenantId,
      dto.reasonCodeId,
      new Date(String(dto.startTime)),
    );
    const { values, basis } = applyCodeDefaults(defaults, {
      impactCodeId: dto.impactCodeId as string | undefined,
    });
    const { impactCodeId, ...classification } = values;
    const stated = dto.classification as
      | Partial<EventClassification>
      | undefined;
    return {
      ...dto,
      ...(impactCodeId ? { impactCodeId } : {}),
      classification: { ...stated, ...classification },
      classificationBasis: Object.keys(basis).length > 0 ? basis : null,
    };
  }

  /**
   * Plan 3.8: the tenant's active `coding_default` rules fill the axes the source and the reason code
   * left open, each with its `declarative_rule` basis (a default, never a user override).
   */
  private async withRuleDefaults(
    context: SourceEventContext,
    dto: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const classification = (dto.classification ??
      {}) as Partial<EventClassification>;
    const impactCodeId = dto.impactCodeId as string | undefined;
    const open = openAxesOf({ ...classification, impactCodeId });
    if (open.size === 0) return dto;
    const rules = await this.rulesFor(context);
    if (rules.length === 0) return dto;
    const draft = prepareCreate(dto);
    const fill = fillOpenAxes(
      rules,
      {
        ...draft,
        eventType: dto.eventType as string,
        source: context.sourceSystem,
        reasonCodeId: dto.reasonCodeId as string | undefined,
        impactCodeId,
        unitId: String(dto.unitId),
        assetId: dto.assetId as string | undefined,
      },
      open,
    );
    if (Object.keys(fill.basis).length === 0) return dto;
    return {
      ...dto,
      ...(fill.values.impactCodeId
        ? { impactCodeId: fill.values.impactCodeId }
        : {}),
      classification: { ...classification, ...filledClassification(fill) },
      classificationBasis: withRuleBasis(
        dto.classificationBasis as ClassificationBasis | null | undefined,
        fill,
      ),
    };
  }

  private rulesFor(context: SourceEventContext): Promise<ActiveCodingRule[]> {
    const cached = this.batchRules.get(context);
    if (cached) return cached;
    const loading = this.ruleDefaults.activeRules(context.tenantId);
    this.batchRules.set(context, loading);
    loading.catch(() => this.batchRules.delete(context));
    return loading;
  }
}
