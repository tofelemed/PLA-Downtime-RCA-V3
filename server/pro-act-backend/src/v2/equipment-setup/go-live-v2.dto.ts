import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { IsInstant } from '../../common/validation/instant.validator';

/** Body of `POST /v2/units/{id}/go-live` (7.8): the instant the unit is live from; default now, never in the future. */
export class GoLiveV2Dto {
  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'Live from this instant (default now); a future instant is 400 GO_LIVE_IN_FUTURE.',
  })
  @IsOptional()
  @IsInstant()
  from?: string;
}

/** Query of `GET /v2/equipment-setup/go-live` (7.8): the unit, and the instant the gate is read at (default now). */
export class GoLiveCheckQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  unitId: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsInstant()
  from?: string;
}
