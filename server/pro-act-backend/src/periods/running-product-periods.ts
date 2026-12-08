import { EntityManager } from 'typeorm';
import { ProductionPeriod } from './entities/production-period.entity';
import { CARRY_IN_HORIZON_DAYS } from './product-evidence';

/**
 * 5.3b (P03): the periods whose running product a grade transition of `unitId` starting at `from` can change: the
 * unit's not-reconciled, not-retired periods that end after `from` and start before the unit's next grade transition
 * (the product carries in until then, for at most `CARRY_IN_HORIZON_DAYS`, P5 review M8). Periods without an active slice are left to the materializer and the job's own
 * re-resolution. Uses IDX_production_events_tenant_unit_start.
 */
export function runningProductPeriods(
  manager: EntityManager,
  scope: { tenantId: string; unitId: string; from: Date },
): Promise<ProductionPeriod[]> {
  return manager
    .getRepository(ProductionPeriod)
    .createQueryBuilder('p')
    .where('p.tenantId = :tenantId AND p.unitId = :unitId', scope)
    .andWhere('p.utcEnd > :from', scope)
    .andWhere('p.utcStart <= :horizonEnd', {
      horizonEnd: new Date(
        scope.from.getTime() + CARRY_IN_HORIZON_DAYS * 86_400_000,
      ),
    })
    .andWhere(`p.stateReadiness <> 'reconciled' AND p.retiredAt IS NULL`)
    .andWhere(
      `EXISTS (SELECT 1 FROM "period_product_slices" s WHERE s."period_id" = p."id" AND s."superseded_at" IS NULL)`,
    )
    .andWhere(
      `p.utcStart < COALESCE((SELECT min(e."start_time") FROM "production_events" e
          WHERE e."tenant_id" = :tenantId AND e."unit_id" = :unitId AND e."physical_type" = 'grade_transition'
            AND e."physical_state" IN ('open', 'closed') AND e."start_time" > :from), 'infinity'::timestamptz)`,
    )
    .getMany();
}
