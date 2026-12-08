import { toBooleanParam } from '../../common/dto/query-param.transformers';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateBy,
  ValidateNested,
  ValidationOptions,
} from 'class-validator';
import { CoverageGatePolicy } from '../../domain/actuals/period/period-actuals.types';
import {
  MaterialityRule,
  MonthClosePolicy,
} from '../../domain/close/month-close-policy';
import { ReconciliationSlaPolicy } from '../../domain/close/sla-policy';
import { CommissioningBackdateDto } from '../common/commissioning-backdate.dto';

const NOTES = 'Why this version (shown in the version history)';

/** Every value of the object is a finite number ≥ 0 (a quantity per unit of measure). */
function IsNonNegativeNumberRecord(options?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'isNonNegativeNumberRecord',
      validator: {
        validate: (value: unknown) =>
          typeof value === 'object' &&
          value !== null &&
          !Array.isArray(value) &&
          Object.values(value).every(
            (item) =>
              typeof item === 'number' && Number.isFinite(item) && item >= 0,
          ),
        defaultMessage: () =>
          '$property must map each unit of measure to a number >= 0',
      },
    },
    options,
  );
}

export class MaterialityDto {
  @ApiProperty({
    description:
      'Route the month to an extra reviewer when a threshold is reached',
  })
  @Transform(toBooleanParam)
  @IsBoolean()
  enabled: boolean;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'number', minimum: 0 },
    example: { t: 50 },
    description:
      'Unit of measure → adjusted quantity at or above which the month needs the extra review',
  })
  @IsObject()
  @IsNonNegativeNumberRecord()
  thresholds: Record<string, number>;

  @ApiProperty({
    type: [String],
    minItems: 1,
    description: 'Roles that may give the extra review',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(64, { each: true })
  reviewerRoles: string[];
}

/** Body of POST /month-close-policies: every editable field of the plant's month close (03 R9: an explicit choice). */
export class MonthClosePolicyCreateDto extends CommissioningBackdateDto {
  @ApiProperty({
    minimum: 1,
    maximum: 20,
    description: 'Quantities are closed by this working day after month end',
  })
  @IsInt()
  @Min(1)
  @Max(20)
  quantitiesCloseWorkingDay: number;

  @ApiProperty({
    minimum: 1,
    maximum: 20,
    description:
      'Finance signs off by this working day after month end; not before the quantities close (422 INVALID_POLICY)',
  })
  @IsInt()
  @Min(1)
  @Max(20)
  financeSignOffWorkingDay: number;

  @ApiProperty({
    description: 'An open change proposal of the month blocks the close',
  })
  @Transform(toBooleanParam)
  @IsBoolean()
  blockOnOpenProposals: boolean;

  @ApiProperty({
    description:
      'Every production day of every unit must be certified before the close',
  })
  @Transform(toBooleanParam)
  @IsBoolean()
  requireCertifiedDays: boolean;

  @ApiProperty({ type: MaterialityDto })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => MaterialityDto)
  materiality: MaterialityDto;

  @ApiPropertyOptional({ maxLength: 2000, description: NOTES })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class EscalationStepDto {
  @ApiProperty({
    minimum: 0,
    exclusiveMinimum: true,
    description: 'Hours after the production day ends',
  })
  @IsNumber()
  @IsPositive()
  afterHours: number;

  @ApiProperty({ maxLength: 64, description: 'The role told at this step' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  role: string;
}

/** Body of POST /reconciliation-sla-policies: every field of the plant's reconciliation deadlines (SME R3 / R6). */
export class ReconciliationSlaPolicyCreateDto extends CommissioningBackdateDto {
  @ApiProperty({
    description: 'Submission due this many hours after the production day ends',
  })
  @IsNumber()
  @IsPositive()
  submitWithinHours: number;

  @ApiProperty({
    description:
      'Approval due this many hours after the production day ends; not before submission (422 INVALID_POLICY)',
  })
  @IsNumber()
  @IsPositive()
  approveWithinHours: number;

  @ApiProperty({
    description:
      'After a rejection the preparer resubmits within this many hours of it',
  })
  @IsNumber()
  @IsPositive()
  resubmitWithinHours: number;

  @ApiProperty({
    type: [EscalationStepDto],
    minItems: 1,
    maxItems: 5,
    description:
      'Escalation levels in ascending afterHours (else 422 INVALID_POLICY)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => EscalationStepDto)
  escalations: EscalationStepDto[];

  @ApiProperty({
    minimum: 1,
    description: 'The n-th rejection of the same revision escalates',
  })
  @IsInt()
  @Min(1)
  rejectionEscalationCount: number;

  @ApiProperty({
    maxLength: 64,
    description: 'The role told at that rejection',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  rejectionEscalationRole: string;

  @ApiPropertyOptional({ maxLength: 2000, description: NOTES })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

/** Body of POST /coverage-gate-policies: the plant's coverage gate, or a unit's own (ACT05). */
export class CoverageGatePolicyCreateDto extends CommissioningBackdateDto {
  @ApiProperty({
    minimum: 0,
    maximum: 1,
    description: 'Share of the period the accepted measurement must cover',
  })
  @IsNumber()
  @Min(0)
  @Max(1)
  requiredCoverageRatio: number;

  @ApiProperty({
    description: 'Below the ratio, estimate the uncovered part proportionally',
  })
  @Transform(toBooleanParam)
  @IsBoolean()
  allowProportionalEstimate: boolean;

  @ApiProperty({
    description: 'Approved substitutions count as accepted measurement',
  })
  @Transform(toBooleanParam)
  @IsBoolean()
  countApprovedSubstitutionsAsAccepted: boolean;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'A unit’s own version; absent = the plant-wide version',
  })
  @IsOptional()
  @IsUUID()
  unitId?: string;

  @ApiPropertyOptional({ maxLength: 2000, description: NOTES })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

const materialityOf = (rule: MaterialityRule): MaterialityRule => ({
  enabled: rule.enabled,
  thresholds: { ...rule.thresholds },
  reviewerRoles: [...rule.reviewerRoles],
});

/** The month-close fields the create DTO edits, picked from a policy or a request. */
export function editableMonthClose(source: MonthClosePolicy): MonthClosePolicy {
  return {
    quantitiesCloseWorkingDay: source.quantitiesCloseWorkingDay,
    financeSignOffWorkingDay: source.financeSignOffWorkingDay,
    blockOnOpenProposals: source.blockOnOpenProposals,
    requireCertifiedDays: source.requireCertifiedDays,
    materiality: materialityOf(source.materiality),
  };
}

/** The reconciliation-deadline fields the create DTO edits. */
export function editableSla(
  source: ReconciliationSlaPolicy,
): ReconciliationSlaPolicy {
  return {
    submitWithinHours: source.submitWithinHours,
    approveWithinHours: source.approveWithinHours,
    resubmitWithinHours: source.resubmitWithinHours,
    escalations: source.escalations.map((step) => ({
      afterHours: step.afterHours,
      role: step.role,
    })),
    rejectionEscalationCount: source.rejectionEscalationCount,
    rejectionEscalationRole: source.rejectionEscalationRole,
  };
}

/** The coverage-gate fields the create DTO edits. */
export function editableCoverageGate(
  source: CoverageGatePolicy,
): CoverageGatePolicy {
  return {
    requiredCoverageRatio: source.requiredCoverageRatio,
    allowProportionalEstimate: source.allowProportionalEstimate,
    countApprovedSubstitutionsAsAccepted:
      source.countApprovedSubstitutionsAsAccepted,
  };
}
