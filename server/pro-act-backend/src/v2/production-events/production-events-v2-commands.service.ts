import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { assertRevision } from '../../common/concurrency/revision';
import {
  RequestContext,
  requireTenantId,
} from '../../common/context/request-context';
import { scopedQuery } from '../../common/query/scoped-query';
import { CodeDefaultsService } from '../../code-library/code-defaults.service';
import {
  assertWrittenNotInFuture,
  prepareCreate,
} from '../../production-event/event-write-model';
import { ProductionEvent } from '../../production-event/production-event.entity';
import { ProductionEventService } from '../../production-event/production-event.service';
import { EventFacts } from '../../production-event/revisions/event-facts';
import { EventRevisionService } from '../../production-event/revisions/event-revision.service';
import { actorFromContext } from '../../production-event/revisions/revision-actor';
import { latestSourceRevision } from '../../production-event/revisions/revision-store';
import { FailureDictionaryValidator } from '../../reliability/failure-dictionary/failure-dictionary.validator';
import { RuleClassificationService } from '../../rules/rule-classification.service';
import { clearedReason } from './cleared-reason';
import { withCodeDefaults, withRuleDefaults } from './coding-defaults';
import { assertDispositionClass } from './disposition-class';
import { EventReferencesValidator } from './event-references.validator';
import {
  assertImpact,
  assertIntervalEditable,
  editableColumns,
  MANUAL_SOURCE,
  patchColumns,
  writeInput,
} from './event-write-columns';
import {
  assertGradeChange,
  effectiveLinks,
  NO_GRADE_LINKS,
} from './grade-change';
import { assertPlannedEnd } from './planned-end';
import {
  CreateProductionEventV2Dto,
  PatchProductionEventV2Dto,
} from './production-event-v2-write.dto';
import { lossColumnsOf } from './production-loss-columns';
import { reasonColumns } from './reason-columns';
import { assertMaySplitReasons } from './reason-split-roles';
import { patchReasonWeights } from './reason-weight-columns';

/** Writes of the v2 event resource (DT08 manual create, user edits with `If-Match`). */
@Injectable()
export class ProductionEventsV2CommandService {
  constructor(
    @InjectRepository(ProductionEvent)
    private readonly events: Repository<ProductionEvent>,
    private readonly lifecycle: ProductionEventService,
    private readonly references: EventReferencesValidator,
    private readonly revisions: EventRevisionService,
    private readonly codeDefaults: CodeDefaultsService,
    private readonly ruleDefaults: RuleClassificationService,
    private readonly clock: Clock,
    private readonly failureCodes: FailureDictionaryValidator,
  ) {}

  /** Creates a manual event in the caller's tenant; returns its id. */
  async create(
    context: RequestContext,
    dto: CreateProductionEventV2Dto,
  ): Promise<string> {
    const tenantId = requireTenantId(context);
    await this.references.assertUnitOwned(tenantId, dto.unitId);
    await this.references.assertOwned(tenantId, dto.unitId, dto, {
      at: new Date(dto.startTime),
    });
    await this.failureCodes.assertCodes({
      tenantId,
      assetId: dto.assetId ?? null,
      at: new Date(dto.startTime),
      values: dto,
    });
    const coded = await withRuleDefaults(
      this.ruleDefaults,
      tenantId,
      dto,
      await withCodeDefaults(
        this.codeDefaults,
        tenantId,
        dto,
        new Date(dto.startTime),
      ),
    );
    const fields = prepareCreate({
      ...writeInput(coded.dto),
      eventType: dto.eventType,
      source: MANUAL_SOURCE,
    });
    assertImpact(fields, dto.impactFraction);
    assertPlannedEnd(fields.startTime, dto.plannedEndTime);
    assertGradeChange(fields.physicalType, effectiveLinks(NO_GRADE_LINKS, dto));
    assertDispositionClass(fields.physicalType, dto.dispositionClass ?? null);
    assertWrittenNotInFuture(fields, this.clock.now());
    const id = randomUUID();
    const event = this.events.create({
      ...editableColumns(dto),
      ...lossColumnsOf(fields.physicalType, dto),
      ...coded.columns,
      id,
      canonicalId: id,
      tenantId,
      organizationId: context.organizationId ?? undefined,
      unitId: dto.unitId,
      planId: dto.planId,
      eventId: dto.eventId,
      eventType: dto.eventType,
      source: MANUAL_SOURCE,
      ...fields,
    } as Partial<ProductionEvent>);
    const saved = await this.revisions.createEvent(
      event,
      actorFromContext(context),
    );
    await this.lifecycle.publishCreated(saved);
    return id;
  }

  /**
   * Applies user fields when the stored revision is `expectedRevision` (412 otherwise). Source-owned
   * events keep their interval: only manual events accept start/end changes (409 SOURCE_OWNED). The
   * write is a user revision (plan 1.2): coding revision, effective revision, source overrides.
   */
  async patch(
    context: RequestContext,
    id: string,
    expectedRevision: number,
    dto: PatchProductionEventV2Dto,
  ): Promise<void> {
    const tenantId = requireTenantId(context);
    const existing = await scopedQuery(this.events, 'event', {
      context,
      unitProperty: 'unitId',
    })
      .andWhere('event.id = :id', { id })
      .getOne();
    if (!existing) {
      throw notFound();
    }
    assertRevision(existing.rowVersion, expectedRevision);
    await this.references.assertOwned(tenantId, existing.unitId, dto, {
      at: dto.startTime ? new Date(dto.startTime) : existing.startTime,
      storedReasonCodeId: existing.reasonCodeId,
    });
    await this.failureCodes.assertCodes({
      tenantId,
      assetId: dto.assetId === undefined ? existing.assetId : dto.assetId,
      at: dto.startTime ? new Date(dto.startTime) : existing.startTime,
      values: dto,
    });
    assertIntervalEditable(existing, dto);
    const weighted = await patchReasonWeights(this.references, tenantId, {
      existing,
      dto,
    });
    assertMaySplitReasons(
      context,
      existing.reasonWeights,
      weighted.reasonWeights,
    );
    const coded = await withCodeDefaults(
      this.codeDefaults,
      tenantId,
      { ...dto, reasonCodeId: weighted.reasonCodeId ?? dto.reasonCodeId },
      existing.startTime,
    );
    const now = this.clock.now();
    const sourceFacts = await this.sourceFactsWhenCleared(existing, dto);
    let released: readonly string[] = [];
    const updated = await this.revisions.applyUserChange({
      actor: actorFromContext(context),
      eventId: id,
      tenantId,
      expectedRowVersion: expectedRevision,
      reason: dto.changeReason?.trim() || undefined,
      patch: (locked) => {
        const cleared = clearedReason(locked, coded.dto, sourceFacts);
        released = cleared.released;
        return {
          ...patchColumns(
            locked,
            { ...coded.dto, ...cleared.classification },
            now,
          ),
          ...reasonColumns(locked, coded),
          ...cleared.columns,
          ...weighted,
        };
      },
      releaseOverrides: () => released,
    });
    if (!updated) {
      throw notFound();
    }
    this.lifecycle.publishUpdated(updated);
  }

  /** The latest source facts of an event whose reason this request clears (the classification to go back to). */
  private async sourceFactsWhenCleared(
    existing: ProductionEvent,
    dto: PatchProductionEventV2Dto,
  ): Promise<EventFacts | null> {
    if (dto.reasonCodeId !== null || !existing.reasonCodeId) return null;
    const source = await latestSourceRevision(this.events.manager, existing.id);
    return source?.sourceFacts ?? null;
  }
}

function notFound(): NotFoundException {
  return new NotFoundException({ code: 'NOT_FOUND', message: 'Not found' });
}
