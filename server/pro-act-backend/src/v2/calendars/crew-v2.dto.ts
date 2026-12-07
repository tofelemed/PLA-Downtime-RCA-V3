import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { IsOperationalDate } from '../../common/validation/instant.validator';
import { ListQueryDto } from '../common/list-query.dto';
import { IsShiftNameOrNullEach } from './shift-name-or-null.validator';

export class CrewCreateDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Default: the tenant default site',
  })
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @ApiProperty({ example: 'Crew A' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;
}

export class CrewListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  siteId?: string;
}

export class RotationPatternDto {
  @ApiProperty({
    format: 'date',
    example: '2026-10-05',
    description: 'Operational date of cycle[0]',
  })
  @IsOperationalDate()
  anchorDate: string;

  @ApiProperty({
    type: [String],
    nullable: true,
    example: ['A', 'A', 'B', 'B', 'C', 'C', null, null],
    description: 'Shift name per day of the cycle; null = off',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(366)
  @IsShiftNameOrNullEach()
  cycle: Array<string | null>;
}

/** Body of POST /crew-rotations. */
export class CrewRotationCreateDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  crewId: string;

  @ApiProperty({ type: RotationPatternDto })
  @ValidateNested()
  @Type(() => RotationPatternDto)
  pattern: RotationPatternDto;

  @ApiProperty({ format: 'date', example: '2026-10-10' })
  @IsOperationalDate()
  effectiveFrom: string;

  @ApiPropertyOptional({
    format: 'date',
    nullable: true,
    description: 'Exclusive end date',
  })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsOperationalDate()
  effectiveTo?: string | null;
}

/**
 * Body of PATCH /crew-rotations/:id (D-P7-2). `effectiveTo` (a date or null = no end) may change at any time to
 * the next operational date or later; `pattern` and `effectiveFrom` only before the rotation starts.
 */
export class CrewRotationChangeDto {
  @ApiPropertyOptional({
    format: 'date',
    nullable: true,
    description: 'Exclusive end date; null = no end',
  })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsOperationalDate()
  effectiveTo?: string | null;

  @ApiPropertyOptional({ type: RotationPatternDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => RotationPatternDto)
  pattern?: RotationPatternDto;

  @ApiPropertyOptional({ format: 'date', example: '2026-11-10' })
  @IsOptional()
  @IsOperationalDate()
  effectiveFrom?: string;
}

export class CrewRotationListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  crewId?: string;
}
