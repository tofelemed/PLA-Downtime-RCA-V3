import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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
import { sourceCodingOf } from './source-coding';
import {
  SourceEventContext,
  SourceEventVersion,
  sourceColumnsOf,
  StoredSourceEvent,
} from './source-event';

/**
 * Source event → production event, whatever the connector (PI frame, MQTT message): a known event gets a
 * source revision (codes are taken on create only, plan 1.2; a different resolved reason opens a review
 * item, F2); a new one is created as the connector with the code-rule classification defaults and then
 * the active `coding_default` rules (plan 3.8).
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

  async storeEvent(
    context: SourceEventContext,
    dto: Record<string, unknown>,
    facts: EventFacts,
    version: SourceEventVersion,
  ): Promise<StoredSourceEvent> {
    const existing = await this.events.findOne({
      where: { eventId: String(dto.eventId), tenantId: context.tenantId },
      select: { id: true },
    });
    if (existing) {
      const outcome = await this.revisions.applySourceRevision(
        existing.id,
        { ...sourceColumnsOf(dto), ...facts },
        {
          actorKind: 'connector',
          sourceRevision: version.sourceRevision ?? version.end?.toISOString(),
          sourceCoding: sourceCodingOf(dto, facts.reason),
        },
        () => this.rulesFor(context),
      );
      return {
        outcome: outcome === 'revised' ? 'updated' : 'unchanged',
        eventId: existing.id,
      };
    }
    const classified = await this.withRuleDefaults(
      context,
      await this.withCodeDefaults(context.tenantId, dto),
    );
    const created = await this.lifecycle.create(
      classified as unknown as CreateProductionEventDto,
      CONNECTOR_ACTOR,
      facts,
    );
    return { outcome: 'created', eventId: created.id };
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

  /** Classification defaults of the resolved reason code (rule in force at the event start). */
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
    return {
      ...dto,
      ...(impactCodeId ? { impactCodeId } : {}),
      classification,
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
