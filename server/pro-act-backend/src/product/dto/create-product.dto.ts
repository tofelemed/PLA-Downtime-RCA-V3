import { Transform } from 'class-transformer';
import { toBooleanParam } from '../../common/dto/query-param.transformers';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  MaxLength,
} from 'class-validator';

export class CreateProductDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ required: false })
  @IsString()
  @MaxLength(36)
  @IsOptional()
  tenantId?: string;

  @ApiProperty({ required: false })
  @IsString()
  @MaxLength(36)
  @IsOptional()
  organizationId?: string;

  @ApiProperty({ required: false })
  @IsString()
  @MaxLength(36)
  @IsOptional()
  unitId?: string;

  @ApiProperty({ required: false, default: true })
  @Transform(toBooleanParam)
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
