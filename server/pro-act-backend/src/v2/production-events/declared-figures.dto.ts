import { toBooleanParam } from '../../common/dto/query-param.transformers';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  Length,
  IsOptional,
  Matches,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const FIGURE = { maxDecimalPlaces: 8 };

/** The plan the OT system declared against (provenance of the planned figure). */
export class DeclaredPlanDto {
  @ApiPropertyOptional({ nullable: true, maxLength: 64 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(64)
  source?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 128 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(128)
  planId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  revision?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(toBooleanParam)
  @IsBoolean()
  approved?: boolean | null;
}

/** The PI tag and event frame the actual figure was read from. */
export class DeclaredPiSourceDto {
  @ApiPropertyOptional({ nullable: true, maxLength: 255 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(255)
  actualTag?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 255 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(255)
  eventFrameId?: string | null;
}

/**
 * Declared mode: the figures the OT system declares for a `production_loss` event. The event's quantity is
 * the shortfall (send both only with equal values). Numbers in the event's unit of measure.
 */
export class DeclaredFiguresDto {
  @ApiPropertyOptional({ type: Number, example: 120, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsNumber(FIGURE)
  planned?: number | null;

  @ApiPropertyOptional({ type: Number, example: 112.5, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsNumber(FIGURE)
  actual?: number | null;

  @ApiProperty({
    example: 7.5,
    minimum: 0,
    description: 'planned - actual, 0 or more; becomes the event quantity',
  })
  @IsNumber(FIGURE)
  @Min(0)
  shortfall!: number;

  @ApiProperty({
    example: 't',
    maxLength: 50,
    description:
      'Unit of the figures (required, 5.4): compared with the slice unit ignoring case and spaces, never converted',
  })
  @IsString()
  @Length(1, 50)
  // M7: whitespace only reads as missing (uom_missing), so it is refused here
  @Matches(/\S/, { message: 'uom must not be blank' })
  uom!: string;

  @ApiPropertyOptional({ nullable: true, maxLength: 64 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(64)
  measurementQuality?: string | null;

  @ApiPropertyOptional({
    type: Boolean,
    nullable: true,
    description:
      "The plant's weigher was faulty, so the actual is an estimate (MQTT gateway measurement_quality.weigher_fault)",
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(toBooleanParam)
  @IsBoolean()
  weigherFault?: boolean | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 500,
    description:
      "The plant's note on how the actual was measured or substituted (MQTT gateway measurement_quality.note)",
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(500)
  qualityNote?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    maxLength: 64,
    example: 'CONFIRMED',
    description: 'OT status, e.g. DETECTED or CONFIRMED',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(64)
  sourceStatus?: string | null;

  @ApiPropertyOptional({ type: DeclaredPlanDto, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @ValidateNested()
  @Type(() => DeclaredPlanDto)
  plan?: DeclaredPlanDto | null;

  @ApiPropertyOptional({ type: DeclaredPiSourceDto, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @ValidateNested()
  @Type(() => DeclaredPiSourceDto)
  piSource?: DeclaredPiSourceDto | null;
}
