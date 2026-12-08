import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EventClassification } from '../../domain/events/event-classification';
import {
  assertWrittenNotInFuture,
  EventWriteInput,
  IntervalModelFields,
  prepareUpdate,
} from '../../production-event/event-write-model';
import { ProductionEvent } from '../../production-event/production-event.entity';
import {
  assertDispositionClass,
  dispositionColumns,
} from './disposition-class';
import { failureColumns } from './failure-detail';
import {
  assertGradeChange,
  effectiveLinks,
  gradeLinkColumns,
} from './grade-change';
import { assertPlannedEnd, plannedEndColumn } from './planned-end';
import { figuresOf, lossColumnsOf } from './production-loss-columns';
import {
  PatchProductionEventV2Dto,
  ProductionEventV2EditableDto,
} from './production-event-v2-write.dto';
import { INTERVAL_FIELDS } from './source-owned-fields';

/** The source of an event a person creates (DT08). */
export const MANUAL_SOURCE = 'Manual';

/**
 * The columns and checks of a v2 event write (split from the command service, fix wave 12): the body as write-model
 * input, the plain editable columns, the impact rule and the PATCH columns against the locked row.
 */
/** 409 SOURCE_OWNED: only manual events accept start/end changes. */
export function assertIntervalEditable(
  existing: ProductionEvent,
  dto: PatchProductionEventV2Dto,
): void {
  if (
    existing.sourceKind !== 'manual' &&
    INTERVAL_FIELDS.some((field) => dto[field] !== undefined)
  ) {
    throw new ConflictException({
      code: 'SOURCE_OWNED',
      message: 'The interval of a source event is owned by its source system',
    });
  }
}

/**
 * Columns of a PATCH against the locked row; 422 INVALID_IMPACT on an inconsistent impact, 422 IN_FUTURE
 * when a changed interval reaches into the future.
 */
export function patchColumns(
  locked: ProductionEvent,
  dto: PatchProductionEventV2Dto,
  now: Date,
): Partial<ProductionEvent> {
  const fields = prepareUpdate(locked, writeInput(dto));
  if (INTERVAL_FIELDS.some((field) => dto[field] !== undefined))
    assertWrittenNotInFuture(fields, now);
  assertImpact(
    fields,
    dto.impactFraction === undefined
      ? locked.impactFraction
      : dto.impactFraction,
  );
  assertPlannedEnd(
    fields.startTime,
    dto.plannedEndTime === undefined
      ? locked.plannedEndTime
      : dto.plannedEndTime,
  );
  assertGradeChange(fields.physicalType, effectiveLinks(locked, dto));
  assertDispositionClass(
    fields.physicalType,
    dto.dispositionClass === undefined
      ? locked.dispositionClass
      : dto.dispositionClass,
  );
  return {
    ...editableColumns(dto),
    ...lossColumnsOf(fields.physicalType, dto, locked),
    ...fields,
  } as Partial<ProductionEvent>;
}

export function writeInput(
  dto: ProductionEventV2EditableDto & { startTime?: string },
): EventWriteInput {
  const classification: Partial<EventClassification> = {
    physicalType: dto.physicalType,
    scheduleClass: dto.scheduleClass,
    oeeComponent: dto.oeeComponent,
    impactMode: dto.impactMode,
  };
  return {
    startTime: dto.startTime,
    endTime: dto.endTime,
    durationSeconds: dto.durationSeconds,
    reasonCodeId: dto.reasonCodeId,
    investigationPending: dto.investigationPending,
    classification,
    quantity: dto.quantity,
    declaredFigures: figuresOf(dto),
  };
}

/** Plain columns copied from the body; `undefined` leaves a column untouched, `null` clears it. */
export function editableColumns(
  dto: ProductionEventV2EditableDto,
): Partial<ProductionEvent> {
  const columns = {
    assetId: dto.assetId,
    originUnitId: dto.originUnitId,
    originAssetId: dto.originAssetId,
    reasonCodeId: dto.reasonCodeId,
    description: dto.description,
    codingNote: dto.codingNote,
    quantity: dto.quantity,
    quantityUom: dto.quantityUom,
    cost: dto.cost,
    impactFraction: dto.impactFraction,
    // plan 1.10: an impact a person states is the manual override unit impact rules never replace
    impactBasis: dto.impactMode === undefined ? undefined : 'stated',
    investigationPending: dto.investigationPending,
    plannedEndTime: plannedEndColumn(dto.plannedEndTime),
    streamCode: dto.streamCode,
    lotCode: dto.lotCode,
    ...failureColumns(dto),
  };
  return {
    ...(Object.fromEntries(
      Object.entries(columns).filter(([, value]) => value !== undefined),
    ) as Partial<ProductionEvent>),
    ...gradeLinkColumns(dto),
    ...dispositionColumns(dto),
  };
}

/** `fractional` needs a 0..1 fraction; every other impact mode must not carry one. */
export function assertImpact(
  fields: IntervalModelFields,
  fraction: string | number | null | undefined,
): void {
  const hasFraction = fraction !== null && fraction !== undefined;
  const value = hasFraction ? Number(fraction) : Number.NaN;
  if (
    fields.impactMode === 'fractional' &&
    (!hasFraction || value < 0 || value > 1)
  ) {
    throw impactError(
      'impactFraction must be between 0 and 1 when impactMode is fractional',
    );
  }
  if (fields.impactMode !== 'fractional' && hasFraction) {
    throw impactError(
      'impactFraction is only allowed when impactMode is fractional',
    );
  }
}

function impactError(message: string): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: 'INVALID_IMPACT',
    message: [message],
    fieldErrors: [{ field: 'impactFraction', message }],
  });
}
