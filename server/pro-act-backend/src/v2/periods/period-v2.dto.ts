import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { IsInstant } from '../../common/validation/instant.validator';
import { toArrayParam } from '../../common/dto/query-param.transformers';
import {
  ADJUSTMENT_BASES,
  ADJUSTMENT_KINDS,
} from '../../periods/entities/actuals-adjustment.entity';
import { READINESS_STATES } from '../../periods/entities/production-period.entity';
import { ListQueryDto } from '../common/list-query.dto';

/** numeric(24,8), signed (corrections may reduce a component). */
const SIGNED_DECIMAL = /^-?\d{1,16}(\.\d{1,8})?$/;

export class PeriodListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ enum: ['utcStart'] })
  @IsOptional()
  @IsIn(['utcStart'])
  sort?: string = undefined;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'Repeat for several units',
  })
  @IsOptional()
  @Transform(toArrayParam)
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  unitIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'Periods with an active slice of these products',
  })
  @IsOptional()
  @Transform(toArrayParam)
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  productIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    enum: READINESS_STATES,
    description: 'Display readiness (workflow states come with 2.8)',
  })
  @IsOptional()
  @Transform(toArrayParam)
  @IsArray()
  @IsIn(READINESS_STATES, { each: true })
  readiness?: string[];
}

export class MaterializePeriodsDto {
  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'Omit for every unit (tenant-wide grant required)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  unitIds?: string[];

  @ApiProperty({
    format: 'date-time',
    description: 'Shift starts from (inclusive), ISO 8601 with offset',
  })
  @IsInstant()
  from: string;

  @ApiProperty({
    format: 'date-time',
    description: 'Shift starts until (exclusive); at most 92 days after from',
  })
  @IsInstant()
  to: string;
}

export class AdjustmentCreateDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Active slice of a period in the caller’s scope',
  })
  @IsUUID()
  sliceId: string;

  @ApiProperty({ enum: ADJUSTMENT_KINDS })
  @IsIn(ADJUSTMENT_KINDS)
  kind: (typeof ADJUSTMENT_KINDS)[number];

  @ApiProperty({
    example: '-2.5',
    description: 'Signed decimal in the slice quantity unit, not zero',
  })
  @Matches(SIGNED_DECIMAL, {
    message: 'quantity must be a signed decimal (16.8)',
  })
  quantity: string;

  @ApiProperty({ enum: ADJUSTMENT_BASES })
  @IsIn(ADJUSTMENT_BASES)
  basis: (typeof ADJUSTMENT_BASES)[number];

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason: string;

  @ApiProperty({
    description:
      'Reference to the evidence (weighbridge ticket, lab report, ...)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  evidenceRef: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Measurement window start, inside the slice window',
  })
  @IsOptional()
  @IsInstant()
  windowFrom?: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Measurement window end (exclusive)',
  })
  @IsOptional()
  @IsInstant()
  windowTo?: string;
}

export class AdjustmentApproveDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}

export class AdjustmentRejectDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason: string;
}
