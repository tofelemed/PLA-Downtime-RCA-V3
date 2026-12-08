import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { toBooleanParam } from '../../common/dto/query-param.transformers';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

/** Trims a string body field; other values pass through to the validators. */
export const trimmed = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class UnitV2CreateDto {
  @ApiProperty({ maxLength: 50, example: 'EXT-LINE-3' })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code: string;

  @ApiProperty({ maxLength: 255 })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Site of the plant (GET /v2/sites); null or absent = the plant default site (422 SITE_NOT_IN_PLANT)',
  })
  @ValidateIf((_dto, value) => value !== null && value !== undefined)
  @IsUUID()
  siteId?: string | null;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({
    description:
      "F01: the unit's losses count in plant totals (absent on create = true); off for a unit whose losses a counted unit downstream already shows",
  })
  @IsOptional()
  // the raw value: implicit conversion would turn any string ('no') into true
  @Transform(toBooleanParam)
  @IsBoolean()
  countsInPlantTotal?: boolean;
}

/** PATCH body: every field optional; `null` clears an optional field. */
export class UnitV2ChangeDto {
  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Site of the plant (GET /v2/sites); null or absent = the plant default site (422 SITE_NOT_IN_PLANT)',
  })
  @ValidateIf((_dto, value) => value !== null && value !== undefined)
  @IsUUID()
  siteId?: string | null;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({
    description:
      "F01: the unit's losses count in plant totals (absent on create = true); off for a unit whose losses a counted unit downstream already shows",
  })
  @IsOptional()
  // the raw value: implicit conversion would turn any string ('no') into true
  @Transform(toBooleanParam)
  @IsBoolean()
  countsInPlantTotal?: boolean;
}
