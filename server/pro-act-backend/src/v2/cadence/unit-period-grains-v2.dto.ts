import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  CADENCE_ROW_STATES,
  CadenceRowState,
} from '../../cadence/entities/unit-period-grain.entity';
import { IsOperationalDate } from '../../common/validation/instant.validator';
import { PERIOD_GRAINS, PeriodGrain } from '../../domain/cadence/period-grain';
import { ListQueryDto } from '../common/list-query.dto';

/** Body of POST /unit-period-grains: a request to account a unit per shift or per production day from a date. */
export class CreateUnitCadenceV2Dto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  unitId: string;

  @ApiProperty({
    format: 'date',
    description: 'First operational date of the new grain',
  })
  @IsOperationalDate()
  fromDate: string;

  @ApiProperty({ enum: PERIOD_GRAINS })
  @IsIn(PERIOD_GRAINS)
  grain: PeriodGrain;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;

  @ApiPropertyOptional({
    format: 'date',
    description:
      'Exclusive end: from this date the grain in force before the request returns (one day = fromDate + 1)',
  })
  @IsOptional()
  @IsOperationalDate()
  untilDate?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'The open declared_grain_mismatch review item of an event of the unit the request answers ("Account this day per day / per shift"); it is resolved accepted_source once the approved switch makes the event fit',
  })
  @IsOptional()
  @IsUUID()
  reviewItemId?: string;
}

/** Body of POST /unit-period-grains/requests/:requestId/approve. */
export class ApproveUnitCadenceV2Dto {
  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

/** Body of POST /unit-period-grains/requests/:requestId/reject. */
export class RejectUnitCadenceV2Dto {
  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;
}

/** GET /unit-period-grains: newest first date first; keyset on fromDate, createdAt, id. */
export class UnitCadenceListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  unitId?: string;

  @ApiPropertyOptional({ enum: CADENCE_ROW_STATES })
  @IsOptional()
  @IsIn(CADENCE_ROW_STATES)
  state?: CadenceRowState;
}
