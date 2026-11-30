import { ApiProperty } from '@nestjs/swagger';
import { WEEK_STARTS, WeekStart } from '../../domain/calendar/week-start';
import { BoundedInterval } from '../../domain/time/interval-algebra';
import { PlantClock } from '../../domain/time/plant-clock';

/** A production day as UTC bounds, ISO 8601 `Z`, half-open. */
export class PlantClockWindowV2View {
  @ApiProperty({ format: 'date-time', example: '2026-11-02T02:30:00.000Z' })
  start: string;

  @ApiProperty({
    format: 'date-time',
    example: '2026-11-03T02:30:00.000Z',
    description: 'Exclusive',
  })
  end: string;
}

export class PlantClockDayV2View extends PlantClockWindowV2View {
  @ApiProperty({ format: 'date', example: '2026-11-02' })
  date: string;
}

export class PlantClockRangeV2View extends PlantClockWindowV2View {
  @ApiProperty({ format: 'date', example: '2026-11-01' })
  fromDate: string;

  @ApiProperty({ format: 'date', example: '2026-11-14' })
  toDate: string;

  @ApiProperty({ type: () => PlantClockDayV2View, isArray: true })
  days: PlantClockDayV2View[];
}

/**
 * `GET /v2/plant-clock` (Task 1.3, decision 8): the plant's zone, week, weekend and month calendar, and the
 * production day of an instant, computed by the server so the frontend never computes a production day.
 */
export class PlantClockV2View {
  @ApiProperty({
    example: 'Asia/Tehran',
    description: 'IANA zone of the plant',
  })
  timeZone: string;

  @ApiProperty({
    format: 'date-time',
    description: 'The instant asked about (default now), ISO 8601 Z',
  })
  at: string;

  @ApiProperty({
    format: 'date',
    nullable: true,
    type: String,
    description: 'Production day of `at`; null = no published calendar',
  })
  operationalDate: string | null;

  @ApiProperty({
    nullable: true,
    type: String,
    example: '06:00',
    description: 'HH:mm of the calendar version in force on operationalDate',
  })
  dayStart: string | null;

  @ApiProperty({ type: () => PlantClockWindowV2View, nullable: true })
  dayWindow: PlantClockWindowV2View | null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  calendarVersionId: string | null;

  @ApiProperty({ enum: WEEK_STARTS })
  weekStart: WeekStart;

  @ApiProperty({
    nullable: true,
    type: String,
    description: 'ISO week (Monday weeks) or the first date of the week',
  })
  weekKey: string | null;

  @ApiProperty({
    type: Number,
    isArray: true,
    example: [4, 5],
    description:
      'ISO weekdays that are not working days: 1 = Monday … 7 = Sunday',
  })
  weekendDays: number[];

  @ApiProperty({
    enum: ['gregorian', 'persian'],
    description: 'Month calendar of reports and month close',
  })
  calendarSystem: 'gregorian' | 'persian';

  @ApiProperty({
    nullable: true,
    type: String,
    example: '1405-08',
    description: 'YYYY-MM of operationalDate in calendarSystem',
  })
  monthKey: string | null;

  @ApiProperty({
    type: () => PlantClockRangeV2View,
    nullable: true,
    description: 'Only with fromDate and toDate',
  })
  range: PlantClockRangeV2View | null;
}

export const toWindowView = (
  window: BoundedInterval,
): PlantClockWindowV2View => ({
  start: window.start.toISOString(),
  end: window.end.toISOString(),
});

/** The production day of `at` on `clock` (nulls without a published calendar) and the asked range. */
export function toPlantClockView(
  clock: PlantClock,
  at: Date,
  range: PlantClockRangeV2View | null,
): PlantClockV2View {
  const { timeZone, weekStart, weekendDays, calendarSystem } = clock.settings;
  const plant = { timeZone, at: at.toISOString(), weekStart, calendarSystem };
  const settings = { ...plant, weekendDays: [...weekendDays], range };
  if (!clock.hasCalendar()) {
    return {
      ...settings,
      operationalDate: null,
      dayStart: null,
      dayWindow: null,
      calendarVersionId: null,
      weekKey: null,
      monthKey: null,
    };
  }
  const date = clock.operationalDateAt(at);
  const version = clock.dayStartOn(date);
  return {
    ...settings,
    operationalDate: date,
    dayStart: version.dayStart,
    dayWindow: toWindowView(clock.dayWindow(date)),
    calendarVersionId: version.calendarVersionId,
    weekKey: clock.weekKey(date),
    monthKey: clock.monthKey(date),
  };
}
