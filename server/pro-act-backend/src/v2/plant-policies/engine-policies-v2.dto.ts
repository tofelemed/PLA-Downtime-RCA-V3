import { toBooleanParam } from '../../common/dto/query-param.transformers';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDefined,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  OeePolicy,
  ReconciliationTolerance,
} from '../../periods/engine-policy-bodies';
import {
  BridgeLimitsOption,
  bridgeLimitsOf,
  dayGateOf,
  SubmitGateOption,
  submitGateOf,
} from '../../periods/reconciliation-options';
import { CommissioningBackdateDto } from '../common/commissioning-backdate.dto';

const NOTES = 'Why this version (shown in the version history)';
const UNIT =
  'A unit’s own version; absent = the plant-wide version (422 INVALID_REFERENCE for a unit not of the plant)';
const notNull = (_: object, value: unknown) => value !== null;

/** A coding gate (SME D12): `warn` shows the coded share, `block` refuses below the target (422 CODING_INCOMPLETE). */
export class GateDto {
  @ApiProperty({
    enum: ['warn', 'block'],
    description: '`warn` shows the result; `block` refuses below the target',
  })
  @IsIn(['warn', 'block'])
  mode: 'warn' | 'block';

  @ApiProperty({
    minimum: 0,
    maximum: 1,
    description: 'Share of stopped time that must be coded (0.95 = 95 %)',
  })
  @IsNumber()
  @Min(0)
  @Max(1)
  codedRatioTarget: number;
}

/** Per-unit bridge limits (SME R8); null = no limit. */
export class BridgeLimitsDto {
  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 0,
    description:
      'A bridge line above this quantity (slice unit of measure) is over the limit; null = no limit. ' +
      'Clearing it drops the uncertainty budget that justified it',
  })
  @ValidateIf(notNull)
  @IsNumber()
  @Min(0)
  absolute: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 0,
    maximum: 1,
    description:
      'A bridge line above this share of the slice plan target is over the limit; null = no limit',
  })
  @ValidateIf(notNull)
  @IsNumber()
  @Min(0)
  @Max(1)
  relative: number | null;

  @ApiProperty({
    enum: ['second_review', 'refuse'],
    description:
      'Over the limit: a second independent reviewer before approval, or refused at save',
  })
  @IsIn(['second_review', 'refuse'])
  overLimit: 'second_review' | 'refuse';
}

/**
 * Body of POST /reconciliation-tolerance-policies: every editable field of the tolerance and coding gates (D06,
 * SME D12 / R7 / R8, decision 25). Reversible kinds and the uncertainty budgets are carried over from the base.
 */
export class ToleranceCreateDto extends CommissioningBackdateDto {
  @ApiProperty({
    enum: ['zero', 'percent', 'absolute'],
    description:
      'How the approval tolerance is set; any mode but `absolute` drops the uncertainty budget that justified it',
  })
  @IsIn(['zero', 'percent', 'absolute'])
  mode: 'zero' | 'percent' | 'absolute';

  @ApiProperty({
    minimum: 0,
    description:
      '`percent`: per cent of the slice plan target (0.5 = 0.5 %); `absolute`: quantity in the slice unit of measure; ignored for `zero`',
  })
  @IsNumber()
  @Min(0)
  value: number;

  @ApiProperty({
    minimum: 0,
    exclusiveMinimum: true,
    description: 'Comparison precision, never a tolerance',
  })
  @IsNumber()
  @IsPositive()
  epsilon: number;

  @ApiProperty({
    description:
      'Unexplained loss may be classified as unaccounted at approval',
  })
  @Transform(toBooleanParam)
  @IsBoolean()
  allowUnaccountedClassification: boolean;

  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 0,
    maximum: 1,
    description:
      'Improvement target for unexplained loss as a share of the shortfall (reporting only); null = no target',
  })
  @ValidateIf(notNull)
  @IsNumber()
  @Min(0)
  @Max(1)
  unaccountedTargetOfShortfall: number | null;

  @ApiProperty({ type: GateDto, description: 'Shift submission coding gate' })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => GateDto)
  submitGate: GateDto;

  @ApiProperty({ type: GateDto, description: 'Day certification coding gate' })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => GateDto)
  dayGate: GateDto;

  @ApiProperty({ type: BridgeLimitsDto })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => BridgeLimitsDto)
  bridgeLimits: BridgeLimitsDto;

  @ApiPropertyOptional({ format: 'uuid', description: UNIT })
  @IsOptional()
  @IsUUID()
  unitId?: string;

  @ApiPropertyOptional({ maxLength: 2000, description: NOTES })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

/**
 * Body of POST /oee-core-policies: the OEE core rules (D04, SME Q11). Micro-stops, stop events, transition
 * allowance and the ledger view keep their own routes and are carried over from the base.
 */
export class OeeCoreCreateDto extends CommissioningBackdateDto {
  @ApiProperty({
    description: 'Planned stops inside the schedule reduce availability',
  })
  @Transform(toBooleanParam)
  @IsBoolean()
  plannedStopsInsideScheduleReduceAvailability: boolean;

  @ApiProperty({
    enum: ['performance', 'availability'],
    description: 'The OEE component a rate derate counts against',
  })
  @IsIn(['performance', 'availability'])
  derateComponent: 'performance' | 'availability';

  @ApiProperty({
    enum: ['equal_share', 'first_out'],
    description: 'How overlapping stops share time',
  })
  @IsIn(['equal_share', 'first_out'])
  overlapAllocation: 'equal_share' | 'first_out';

  @ApiPropertyOptional({ format: 'uuid', description: UNIT })
  @IsOptional()
  @IsUUID()
  unitId?: string;

  @ApiPropertyOptional({ maxLength: 2000, description: NOTES })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

/** The tolerance fields the create DTO edits (a version without the options shows their pilot defaults). */
export type EditableTolerance = Pick<
  ReconciliationTolerance,
  | 'mode'
  | 'value'
  | 'epsilon'
  | 'allowUnaccountedClassification'
  | 'unaccountedTargetOfShortfall'
> & {
  submitGate: SubmitGateOption;
  dayGate: SubmitGateOption;
  bridgeLimits: BridgeLimitsOption;
};

const gateOf = (gate: SubmitGateOption): SubmitGateOption => ({
  mode: gate.mode,
  codedRatioTarget: gate.codedRatioTarget,
});

/** The tolerance fields the create DTO edits, picked from a policy or a request (no uncertainty budget). */
export function editableTolerance(
  source: ReconciliationTolerance | EditableTolerance,
): EditableTolerance {
  const limits = bridgeLimitsOf(source);
  return {
    mode: source.mode,
    value: source.value,
    epsilon: source.epsilon,
    allowUnaccountedClassification: source.allowUnaccountedClassification,
    unaccountedTargetOfShortfall: source.unaccountedTargetOfShortfall,
    submitGate: gateOf(submitGateOf(source)),
    dayGate: gateOf(dayGateOf(source)),
    bridgeLimits: {
      absolute: limits.absolute,
      relative: limits.relative,
      overLimit: limits.overLimit,
    },
  };
}

/**
 * The drafted tolerance: the base with the edited fields. Reversible kinds are kept; the base's uncertainty budget
 * is kept only while the mode stays `absolute`, and its bridge-limit budget only while `bridgeLimits.absolute` stays
 * set (the parser refuses either otherwise).
 */
export function draftTolerance(
  base: ReconciliationTolerance,
  fields: EditableTolerance,
): ReconciliationTolerance {
  const { uncertaintyBudgetId, ...rest } = base;
  const limitBudget = base.bridgeLimits?.uncertaintyBudgetId;
  const keepLimitBudget =
    limitBudget !== undefined && fields.bridgeLimits.absolute !== null;
  return {
    ...rest,
    ...fields,
    bridgeLimits: {
      ...fields.bridgeLimits,
      ...(keepLimitBudget ? { uncertaintyBudgetId: limitBudget } : {}),
    },
    ...(uncertaintyBudgetId !== undefined && fields.mode === 'absolute'
      ? { uncertaintyBudgetId }
      : {}),
  };
}

/** The OEE core fields the create DTO edits. */
export type EditableOeeCore = Pick<
  OeePolicy,
  | 'plannedStopsInsideScheduleReduceAvailability'
  | 'derateComponent'
  | 'overlapAllocation'
>;

/** The OEE core fields, picked from a policy or a request. */
export function editableOeeCore(source: EditableOeeCore): EditableOeeCore {
  return {
    plannedStopsInsideScheduleReduceAvailability:
      source.plannedStopsInsideScheduleReduceAvailability,
    derateComponent: source.derateComponent,
    overlapAllocation: source.overlapAllocation,
  };
}

/** The drafted OEE rules: the base with the core fields edited; every other field carried over. */
export function draftOeeCore(
  base: OeePolicy,
  fields: EditableOeeCore,
): OeePolicy {
  return { ...base, ...fields };
}
