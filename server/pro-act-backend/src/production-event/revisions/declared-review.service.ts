import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { declaredIdentityGap } from '../../domain/events/declared-figures';
import { AccountingPoliciesService } from '../../periods/accounting-policies.service';
import { ProductionEvent } from '../production-event.entity';
import { reviewDay, reviewEventDay, UnitDate } from './declared-day-items';
import { ReviewItemKind } from './event-review-item.entity';
import { openOnce, resolveOpen, ReviewedEvent } from './review-item-rows';

/**
 * Declared mode: the review items a `production_loss` event raises when it is created by hand, changed by a
 * user or revised by its source. One open item per kind and event (a later check finding the same problem
 * keeps it). A duplicate declaration raises `duplicate_declared_loss` on both events. A source revision
 * whose figures now satisfy the identity resolves the open identity item as `accepted_source`. The day findings
 * (P4 4.7: grain, unknown shift, window against the production date's periods) are raised and resolved on every
 * review, and again for a whole date by `reviewDay` when its periods change.
 */
@Injectable()
export class DeclaredReviewService {
  constructor(private readonly policies: AccountingPoliciesService) {}

  async reviewIn(
    manager: EntityManager,
    event: ProductionEvent,
    sourceRevisionId: string | null,
  ): Promise<void> {
    if (event.physicalType !== 'production_loss' || !event.endTime) return;
    if (event.retractedAt) return;
    const others = await overlappingOthers(manager, event);
    const wanted = new Map<ReviewItemKind, boolean>([
      ['declared_identity_mismatch', await this.identityBroken(manager, event)],
      ['duplicate_declared_loss', others.length > 0],
    ]);
    for (const [kind, raised] of wanted) {
      if (raised) await openOnce(manager, event, kind, sourceRevisionId);
    }
    for (const other of others) {
      await openOnce(manager, other, 'duplicate_declared_loss', null);
    }
    if (!wanted.get('declared_identity_mismatch')) {
      await resolveOpen(manager, event.id, 'declared_identity_mismatch');
    }
    if (event.tenantId && event.unitId) {
      await reviewEventDay(
        manager,
        { id: event.id, tenantId: event.tenantId, unitId: event.unitId },
        sourceRevisionId,
      );
    }
  }

  /** Re-reviews the day findings of every live declared event of the unit and date (P4 4.7). */
  reviewDay(manager: EntityManager, day: UnitDate): Promise<void> {
    return reviewDay(manager, day);
  }

  private async identityBroken(
    manager: EntityManager,
    event: ProductionEvent,
  ): Promise<boolean> {
    if (!event.declaredFigures || !event.unitId || !event.tenantId)
      return false;
    const { lossAccounting } = await this.policies.resolveEngine(
      manager,
      { tenantId: event.tenantId, unitId: event.unitId },
      event.startTime,
    );
    return (
      Math.abs(declaredIdentityGap(event.declaredFigures)) >
      lossAccounting.identityTolerance
    );
  }
}

/** The other live declared production loss events of the unit overlapping the event (IDX_production_events_declared). */
async function overlappingOthers(
  manager: EntityManager,
  event: ProductionEvent,
): Promise<ReviewedEvent[]> {
  const rows: Array<{ id: string; tenant_id: string }> = await manager.query(
    `SELECT "id", "tenant_id" FROM "production_events"
      WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "physical_type" = 'production_loss'
        AND "declared_figures" IS NOT NULL AND "retracted_at" IS NULL AND "id" <> $3
        AND "start_time" < $5 AND "end_time" > $4
      ORDER BY "start_time", "id" LIMIT 20`,
    [event.tenantId, event.unitId, event.id, event.startTime, event.endTime],
  );
  return rows.map((r) => ({ id: r.id, tenantId: r.tenant_id }));
}
