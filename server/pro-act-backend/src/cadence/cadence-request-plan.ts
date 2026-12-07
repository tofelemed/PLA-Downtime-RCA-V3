import { UnprocessableEntityException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { EntityManager } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import {
  CadenceRuleError,
  rebuildRange,
  RequestedRow,
  requestRows,
} from '../domain/cadence/unit-cadence';
import type { DayRange } from '../periods/day-blockers';
import { CreateUnitCadenceV2Dto } from '../v2/cadence/unit-period-grains-v2.dto';
import {
  assertDayNeedsDeclared,
  assertNoApprovedDay,
  assertRangeSize,
} from './cadence-guards';
import {
  CadencePreview,
  UnitPeriodGrain,
} from './entities/unit-period-grain.entity';
import { loadCadenceRows } from './unit-cadence.loader';

const asUnprocessable = (error: unknown): never => {
  if (error instanceof CadenceRuleError) {
    throw new UnprocessableEntityException({
      code: error.code,
      message: error.message,
    });
  }
  throw error;
};

export interface RequestPlan {
  rows: RequestedRow[];
  range: DayRange;
}

/** The rows the request adds and the dates it rebuilds, against the unit's approved timeline (422 CADENCE_*). */
export async function planRequest(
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
export function insertRequest(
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
export async function runGuards(
  manager: EntityManager,
  range: DayRange,
  grain: UnitPeriodGrain['grain'],
): Promise<void> {
  await assertRangeSize(manager, range);
  if (grain === 'day') await assertDayNeedsDeclared(manager, range);
  await assertNoApprovedDay(manager, range);
}
