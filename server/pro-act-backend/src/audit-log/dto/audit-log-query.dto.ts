import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { IsInstant } from '../../common/validation/instant.validator';

/** Query of the v1 request log (`GET /audit-logs`); the window is RFC 3339 instants (R4). */
export class AuditLogQueryDto {
  @ApiPropertyOptional({ description: 'must be the acting tenant when given' })
  @IsOptional()
  @IsString()
  tenantId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  entityType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  entityId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  action?: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Entries created at or after this instant',
  })
  @IsOptional()
  @IsInstant()
  startDate?: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Entries created at or before this instant',
  })
  @IsOptional()
  @IsInstant()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'page size 1-500 (default 500; larger values are capped)',
  })
  @IsOptional()
  @IsString()
  limit?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  offset?: string;
}
