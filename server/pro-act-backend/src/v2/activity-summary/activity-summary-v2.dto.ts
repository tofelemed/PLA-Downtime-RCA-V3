import { ApiProperty } from '@nestjs/swagger';
import { IsInstant } from '../../common/validation/instant.validator';

/** Window of the activity summary: records created in `[from, to)`, at most 400 days. */
export class ActivitySummaryQueryDto {
  @ApiProperty({
    format: 'date-time',
    description:
      'Records created at or after this instant (ISO 8601 with offset)',
  })
  @IsInstant()
  from: string = '';

  @ApiProperty({
    format: 'date-time',
    description:
      'Records created before this instant (exclusive); ≤ 400 days after from',
  })
  @IsInstant()
  to: string = '';
}
