import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsUUID, IsOptional } from 'class-validator';
import { IsInstant } from '../../common/validation/instant.validator';

export class CreateAssetDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty()
  @IsUUID()
  unitId: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  assetType?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  criticality?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  manufacturer?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  model?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  serialNumber?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  status?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  location?: string;

  @ApiProperty({ format: 'date-time', required: false, nullable: true })
  @IsOptional()
  @IsInstant()
  installationDate?: string | null;

  @ApiProperty({ format: 'date-time', required: false, nullable: true })
  @IsOptional()
  @IsInstant()
  lastMaintenanceDate?: string | null;

  @ApiProperty({ format: 'date-time', required: false, nullable: true })
  @IsOptional()
  @IsInstant()
  nextMaintenanceDate?: string | null;

  @ApiProperty({ required: false })
  @IsUUID()
  @IsOptional()
  tenantId?: string;

  @ApiProperty({ required: false })
  @IsUUID()
  @IsOptional()
  organizationId?: string;
}
