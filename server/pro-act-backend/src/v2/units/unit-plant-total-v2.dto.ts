import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { toBooleanParam } from '../../common/dto/query-param.transformers';
import {
  VERSION_STATES,
  VersionState,
} from '../../domain/profiles/profile.types';
import { FocusParam } from '../common/focus-param';
import { ListQueryDto } from '../common/list-query.dto';
import { EffectiveDto } from '../profiles/profile-v2.dto';

/** Body of POST /unit-plant-total-versions: a draft change of a unit's "counts in plant total" (P5 review I7). */
export class UnitPlantTotalVersionCreateDto extends EffectiveDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  unitId: string;

  @ApiProperty({
    description:
      "F01: the unit's losses count in plant totals from effectiveFrom; off for a unit whose losses a counted unit downstream already shows",
  })
  // the raw value: implicit conversion would turn any string ('no') into true
  @Transform(toBooleanParam)
  @IsBoolean()
  countsInPlantTotal: boolean;

  @ApiProperty({
    example: 'The reactor feeds Extruder1, which measures its output again',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason: string;
}

export class UnitPlantTotalVersionListQueryDto extends ListQueryDto {
  @FocusParam()
  focus?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  unitId?: string;

  @ApiPropertyOptional({ enum: VERSION_STATES })
  @IsOptional()
  @IsIn(VERSION_STATES)
  state?: VersionState;
}
