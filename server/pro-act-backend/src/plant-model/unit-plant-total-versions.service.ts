import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { scopedQuery } from '../common/query/scoped-query';
import { notFound } from '../profiles/profile-errors';
import { ProfileReferences } from '../profiles/profile-references';
import { validityOf } from '../profiles/profiles.service';
import {
  approveVersion,
  nextVersion,
  retireVersion,
} from '../profiles/versioning';
import { UnitPlantTotalVersion } from './entities/unit-plant-total-version.entity';
import { closedMonthsEnd, plantTotalFlagSql } from './plant-total-flag-sql';

export interface NewUnitPlantTotalVersion {
  unitId: string;
  countsInPlantTotal: boolean;
  reason: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
}

const WHAT = 'plant total setting';

/** 409 MONTH_CLOSED: the change would reach into a month whose close is not open. */
async function assertAfterClosedMonths(
  manager: EntityManager,
  tenantId: string,
  from: Date,
): Promise<void> {
  const boundary = await closedMonthsEnd(manager, tenantId);
  if (boundary && from < boundary) {
    throw new ConflictException({
      code: 'MONTH_CLOSED',
      message: `a closed month keeps its totals: start the change at or after ${boundary.toISOString()}`,
      details: { earliestFrom: boundary.toISOString() },
    });
  }
}

/** The unit's cached flag follows the version in force now. */
async function refreshCache(
  manager: EntityManager,
  row: UnitPlantTotalVersion,
): Promise<void> {
  const flag = plantTotalFlagSql({
    tenant: '$1',
    unitId: 'u."id"',
    at: 'now()',
    cached: 'u."counts_in_plant_total"',
  });
  await manager.query(
    `UPDATE "units" u SET "counts_in_plant_total" = ${flag} WHERE u."tenant_id" = $1 AND u."id" = $2`,
    [row.tenantId, row.unitId],
  );
}

/**
 * "Counts in plant total" as an effective-dated change (P5 review I7, owner rule): drafted by master data, approved
 * by another user (403 SEPARATION_OF_DUTIES; SuperAdmin self-approves), never overlapping an approved version unless
 * superseding it, and never starting inside a closed month (409 MONTH_CLOSED).
 */
@Injectable()
export class UnitPlantTotalVersionsService {
  constructor(
    @InjectRepository(UnitPlantTotalVersion)
    private readonly versions: Repository<UnitPlantTotalVersion>,
    private readonly references: ProfileReferences,
  ) {}

  async create(
    context: RequestContext,
    input: NewUnitPlantTotalVersion,
  ): Promise<UnitPlantTotalVersion> {
    const tenantId = requireTenantId(context);
    await this.references.assertUnit(context, input.unitId);
    const validity = validityOf(input);
    return this.versions.manager.transaction(async (manager) => {
      await assertAfterClosedMonths(manager, tenantId, validity.from);
      const key = { unitId: input.unitId };
      const version = await nextVersion(manager, UnitPlantTotalVersion, key);
      return manager.save(
        manager.create(UnitPlantTotalVersion, {
          tenantId,
          unitId: input.unitId,
          countsInPlantTotal: input.countsInPlantTotal,
          reason: input.reason.trim(),
          effectiveFrom: validity.from,
          effectiveTo: validity.to,
          version,
          state: 'draft',
          createdBy: context.userId,
          updatedBy: context.userId,
        }),
      );
    });
  }

  async get(
    context: RequestContext,
    id: string,
  ): Promise<UnitPlantTotalVersion> {
    const row = await scopedQuery(this.versions, 'v', {
      context,
      unitProperty: 'unitId',
    })
      .andWhere('v.id = :id', { id })
      .getOne();
    if (!row) throw notFound('Plant total setting');
    return row;
  }

  async approve(
    context: RequestContext,
    id: string,
    supersede: boolean,
  ): Promise<UnitPlantTotalVersion> {
    const row = await this.get(context, id);
    return this.versions.manager.transaction(async (manager) => {
      await assertAfterClosedMonths(manager, row.tenantId, row.effectiveFrom);
      const result = await approveVersion(
        manager,
        UnitPlantTotalVersion,
        {
          id,
          key: { unitId: row.unitId },
          supersede,
          actorId: context.userId,
          isSuperAdmin: context.isSuperAdmin,
        },
        WHAT,
      );
      await refreshCache(manager, result.approved);
      return result.approved;
    });
  }

  async retire(
    context: RequestContext,
    id: string,
  ): Promise<UnitPlantTotalVersion> {
    const row = await this.get(context, id);
    return this.versions.manager.transaction(async (manager) => {
      if (row.state === 'approved') {
        await assertAfterClosedMonths(manager, row.tenantId, row.effectiveFrom);
      }
      const retired = await retireVersion(
        manager,
        UnitPlantTotalVersion,
        { id: row.id, actorId: context.userId },
        WHAT,
      );
      await refreshCache(manager, retired);
      return retired;
    });
  }
}
