import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Asset } from '../../asset/asset.entity';
import { Product } from '../../product/product.entity';
import { ProductionEvent } from '../../production-event/production-event.entity';
import { ProductionPlan } from '../../production-plan/production-plan.entity';
import {
  ReasonCodeUnusable,
  reasonCodeUsableAt,
  unusableText,
} from '../../domain/codes/reason-code-usable';
import { reasonCodeFactsOf } from '../../reason-code/reason-code-facts';
import { ReasonCode } from '../../reason-code/reason-code.entity';
import { Unit } from '../../unit/unit.entity';

export interface EventReferences {
  assetId?: string | null;
  originUnitId?: string | null;
  originAssetId?: string | null;
  reasonCodeId?: string | null;
  planId?: string | null;
  fromProductId?: string | null;
  toProductId?: string | null;
  recoveryOfEventId?: string | null;
  /** SME E6 */
  streamCode?: string | null;
}

/**
 * Foreign ids in an event body must belong to the acting tenant (WF05): assets and plans to the
 * event's unit, reason codes to the tenant's own library (plan 1.3, NFR01: shared tenant-less codes are
 * no longer accepted) and usable at the event start (D-P7-5). Answers 422 without saying whether the id
 * exists elsewhere.
 */
@Injectable()
export class EventReferencesValidator {
  constructor(
    @InjectRepository(Asset) private readonly assets: Repository<Asset>,
    @InjectRepository(ReasonCode)
    private readonly reasons: Repository<ReasonCode>,
    @InjectRepository(ProductionPlan)
    private readonly plans: Repository<ProductionPlan>,
    @InjectRepository(Unit) private readonly units: Repository<Unit>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
    @InjectRepository(ProductionEvent)
    private readonly events: Repository<ProductionEvent>,
  ) {}

  /** 404 unless the unit belongs to the tenant (no existence leak across tenants). */
  async assertUnitOwned(tenantId: string, unitId: string): Promise<void> {
    if ((await this.units.countBy({ id: unitId, tenantId })) === 0) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Unit not found',
      });
    }
  }

  /**
   * `coding.at` = the event's start (stored or new); the reason code is checked only when the request sets one
   * other than `coding.storedReasonCodeId` (D-P7-5: stored codings and unrelated edits are never refused).
   */
  async assertOwned(
    tenantId: string,
    unitId: string,
    refs: EventReferences,
    coding: { at: Date; storedReasonCodeId?: string | null },
  ): Promise<void> {
    if (
      refs.assetId &&
      (await this.assets.countBy({ id: refs.assetId, tenantId, unitId })) === 0
    ) {
      throw invalidReference('assetId');
    }
    if (
      refs.planId &&
      (await this.plans.countBy({ id: refs.planId, tenantId, unitId })) === 0
    ) {
      throw invalidReference('planId');
    }
    if (refs.reasonCodeId && refs.reasonCodeId !== coding.storedReasonCodeId) {
      await this.assertReasonCodeUsable(tenantId, {
        reasonCodeId: refs.reasonCodeId,
        at: coding.at,
      });
    }
    await this.assertOriginOwned(tenantId, refs);
    await this.assertGradeLinksOwned(tenantId, unitId, refs);
    await this.assertStreamOwned(tenantId, unitId, refs.streamCode);
  }

  /** SME E6: a stream named on an event is an approved stream of the event's unit. */
  private async assertStreamOwned(
    tenantId: string,
    unitId: string,
    streamCode: string | null | undefined,
  ): Promise<void> {
    if (!streamCode) return;
    const rows = await this.units.manager.query<unknown[]>(
      `SELECT 1 FROM "unit_streams" WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "code" = $3
          AND "state" = 'approved' LIMIT 1`,
      [tenantId, unitId, streamCode],
    );
    if (rows.length === 0) throw invalidReference('streamCode');
  }

  /**
   * LA-08 / SME Q10: transition products are the tenant's; the
   * stop a ramp-up recovers from is a downtime event of the same unit.
   */
  private async assertGradeLinksOwned(
    tenantId: string,
    unitId: string,
    refs: EventReferences,
  ): Promise<void> {
    for (const field of ['fromProductId', 'toProductId'] as const) {
      const id = refs[field];
      if (!id) continue;
      if ((await this.products.countBy({ id, tenantId })) === 0)
        throw invalidReference(field);
    }
    if (!refs.recoveryOfEventId) return;
    const stops = await this.events.countBy({
      id: refs.recoveryOfEventId,
      tenantId,
      unitId,
      physicalType: 'downtime',
    });
    if (stops === 0) throw invalidReference('recoveryOfEventId');
  }

  /** SME D3: the origin unit and asset are the tenant's; an origin asset belongs to the origin unit when one is named. */
  private async assertOriginOwned(
    tenantId: string,
    refs: EventReferences,
  ): Promise<void> {
    if (
      refs.originUnitId &&
      (await this.units.countBy({ id: refs.originUnitId, tenantId })) === 0
    ) {
      throw invalidReference('originUnitId');
    }
    if (!refs.originAssetId) return;
    const where = refs.originUnitId
      ? { id: refs.originAssetId, tenantId, unitId: refs.originUnitId }
      : { id: refs.originAssetId, tenantId };
    if ((await this.assets.countBy(where)) === 0) {
      throw invalidReference('originAssetId');
    }
  }

  /**
   * D-P7-5 (D11): the reason code is the plant's own (422 INVALID_REFERENCE otherwise, as before) and usable for an
   * event starting at `at` — active, effective, a leaf (422 REASON_CODE_NOT_USABLE, `details.reason`). One query.
   */
  async assertReasonCodeUsable(
    tenantId: string,
    input: { reasonCodeId: string; at: Date; field?: string },
  ): Promise<void> {
    await this.assertReasonCodesUsable(tenantId, {
      reasonCodeIds: [input.reasonCodeId],
      at: input.at,
      field: input.field ?? 'reasonCodeId',
    });
  }

  /** D-T5 / D-P7-5: every reason code of a split is the plant's own and usable at `at` (one query). */
  async assertReasonCodesUsable(
    tenantId: string,
    input: {
      reasonCodeIds: readonly string[];
      at: Date;
      field?: string;
    },
  ): Promise<void> {
    const field = input.field ?? 'reasonWeights';
    if (input.reasonCodeIds.length === 0) return;
    const facts = await reasonCodeFactsOf(
      this.reasons.manager,
      tenantId,
      input.reasonCodeIds,
    );
    if (facts.length !== new Set(input.reasonCodeIds).size) {
      throw invalidReference(field);
    }
    for (const code of facts) {
      const reason = reasonCodeUsableAt(code, input.at, code.hasActiveChild);
      if (reason) throw reasonCodeNotUsable(field, code.id, reason);
    }
  }

  /**
   * A bulk command's codes are the plant's own (422 INVALID_REFERENCE, one query, as before D-P7-5). Whether they
   * are usable is checked per event at its own start in the preview and the apply (`reason_code_not_usable`).
   */
  async assertReasonCodesInLibrary(
    tenantId: string,
    reasonCodeIds: readonly string[],
    field: string,
  ): Promise<void> {
    if (reasonCodeIds.length === 0) return;
    const facts = await reasonCodeFactsOf(
      this.reasons.manager,
      tenantId,
      reasonCodeIds,
    );
    if (facts.length !== new Set(reasonCodeIds).size) {
      throw invalidReference(field);
    }
  }
}

/** 422 REASON_CODE_NOT_USABLE: the code exists in the plant's library but cannot be set (D-P7-5). */
function reasonCodeNotUsable(
  field: string,
  reasonCodeId: string,
  reason: ReasonCodeUnusable,
): UnprocessableEntityException {
  const message = `This reason code cannot be used for this stop: ${unusableText(reason)}`;
  return new UnprocessableEntityException({
    code: 'REASON_CODE_NOT_USABLE',
    message: [message],
    details: { reason, reasonCodeId },
    fieldErrors: [{ field, message }],
  });
}

function invalidReference(field: string): UnprocessableEntityException {
  const message = `${field} does not refer to a record of this unit or tenant`;
  return new UnprocessableEntityException({
    code: 'INVALID_REFERENCE',
    message: [message],
    fieldErrors: [{ field, message }],
  });
}
