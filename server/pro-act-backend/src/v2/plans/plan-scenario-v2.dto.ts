import { Transform } from 'class-transformer';
import { toBooleanParam } from '../../common/dto/query-param.transformers';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { ListQueryDto } from '../common/list-query.dto';

/** Planning scenarios (plan 2.3, PLAN04): list query and create body. */
export class ScenarioListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ enum: ['createdAt'] })
  @IsOptional()
  @IsIn(['createdAt'])
  sort?: string = undefined;
}

export class ScenarioCreateDto {
  @ApiProperty({ example: 'Budget 2027' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({
    default: false,
    description:
      'Move the accounting-baseline flag to this scenario (exactly one per tenant)',
  })
  @IsOptional()
  @Transform(toBooleanParam)
  @IsBoolean()
  isAccountingBaseline?: boolean;
}
