import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ListQueryDto } from '../common/list-query.dto';
import { trimmed } from '../units/unit-v2.dto';

export const SITE_SORTS = ['name', 'createdAt'] as const;
const SORT_VALUES = SITE_SORTS.flatMap((field) => [field, `-${field}`]);

/** `GET /api/v2/sites`: keyset paging, a name search and a name or creation-time sort. */
export class SitesListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ enum: SORT_VALUES, default: 'createdAt' })
  @IsOptional()
  @IsIn(SORT_VALUES)
  sort?: string = undefined;

  @ApiPropertyOptional({
    description: 'Case-insensitive search in the site name',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

/** `POST /api/v2/sites`: a new site of the acting plant, named only (its zone and day are the plant's). */
export class SiteV2CreateDto {
  @ApiProperty({ minLength: 1, maxLength: 255, example: 'North yard' })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;
}

/** `PATCH /api/v2/sites/{id}`: rename only. */
export class SiteV2ChangeDto {
  @ApiProperty({ minLength: 1, maxLength: 255 })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;
}
