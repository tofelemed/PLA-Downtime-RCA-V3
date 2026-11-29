import { ApiProperty, OmitType } from '@nestjs/swagger';
import { ProductionEventListQueryDto } from './production-event-list-query.dto';
import { IsInstant } from '../../common/validation/instant.validator';

/**
 * `GET /api/v2/production-events/export`: every filter of the list (same validators), no paging or sort
 * (newest first), and a required window of at most 400 days.
 */
export class ProductionEventExportQueryDto extends OmitType(
  ProductionEventListQueryDto,
  ['cursor', 'limit', 'sort', 'from', 'to'] as const,
) {
  @ApiProperty({
    format: 'date-time',
    description:
      'Window start, ISO 8601 (inclusive); intervals use overlap semantics',
  })
  @IsInstant()
  from!: string;

  @ApiProperty({
    format: 'date-time',
    description:
      'Window end, ISO 8601 (exclusive); at most 400 days after from',
  })
  @IsInstant()
  to!: string;
}
