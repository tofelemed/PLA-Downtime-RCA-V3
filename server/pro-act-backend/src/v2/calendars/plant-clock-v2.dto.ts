import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import {
  IsInstant,
  IsOperationalDate,
} from '../../common/validation/instant.validator';

/** Query of GET /v2/plant-clock: the instant asked about and, optionally, a range of production days. */
export class PlantClockQueryDto {
  @ApiPropertyOptional({
    format: 'date-time',
    example: '2026-11-03T00:30:00Z',
    description:
      'Instant asked about, with seconds and an offset (Z or ±HH:MM); default now',
  })
  @IsOptional()
  @IsInstant()
  at?: string;

  @ApiPropertyOptional({
    format: 'date',
    example: '2026-11-01',
    description:
      'First production day of a range (inclusive); only together with toDate',
  })
  @IsOptional()
  @IsOperationalDate()
  fromDate?: string;

  @ApiPropertyOptional({
    format: 'date',
    example: '2026-11-14',
    description:
      'Last production day of a range (inclusive); only together with fromDate, at most REPORT_MAX_WINDOW_DAYS days',
  })
  @IsOptional()
  @IsOperationalDate()
  toDate?: string;
}
