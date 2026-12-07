import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { LIST_LIMIT_MAX } from '../common/list-query.dto';
import { ALERT_PAGE_DEFAULT } from './gateway-health-v2.service';

/** `GET /v2/connections/:id/gateway-health/alerts`: a keyset page of open feed alerts, newest raised first. */
export class GatewayAlertPageQueryDto {
  @ApiPropertyOptional({
    description:
      'Opaque cursor returned as alertsNextCursor / nextCursor by the previous page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  cursor?: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: LIST_LIMIT_MAX,
    default: ALERT_PAGE_DEFAULT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(LIST_LIMIT_MAX)
  limit: number = ALERT_PAGE_DEFAULT;
}
