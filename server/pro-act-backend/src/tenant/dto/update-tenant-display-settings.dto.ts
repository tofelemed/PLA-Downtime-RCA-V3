import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import {
  CALENDAR_SYSTEMS,
  CalendarSystem,
  DIGIT_SYSTEMS,
  DigitSystem,
} from '../tenant-display-settings';
import { WEEK_STARTS, WeekStart } from '../../domain/calendar/week-start';
import {
  IsWeekendDays,
  WEEKEND_DAYS_DESCRIPTION,
} from '../weekend-days-validation';

/** Body of `PUT /tenants/:id/display-settings`; omitted fields keep their current value. */
export class UpdateTenantDisplaySettingsDto {
  @ApiProperty({ required: false, enum: CALENDAR_SYSTEMS })
  @IsOptional()
  @IsIn(CALENDAR_SYSTEMS)
  calendarSystem?: CalendarSystem;

  @ApiProperty({ required: false, enum: DIGIT_SYSTEMS })
  @IsOptional()
  @IsIn(DIGIT_SYSTEMS)
  digits?: DigitSystem;

  @ApiProperty({ required: false, enum: WEEK_STARTS })
  @IsOptional()
  @IsIn(WEEK_STARTS)
  weekStart?: WeekStart;

  @ApiProperty({
    required: false,
    type: [Number],
    minimum: 1,
    maximum: 7,
    maxItems: 6,
    uniqueItems: true,
    description: WEEKEND_DAYS_DESCRIPTION,
  })
  @IsOptional()
  @IsWeekendDays()
  weekendDays?: number[];
}
