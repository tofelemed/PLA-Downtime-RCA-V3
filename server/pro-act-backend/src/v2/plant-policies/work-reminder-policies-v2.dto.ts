import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { WorkReminderPolicy } from '../../domain/notifications/work-reminder-policy';
import { CommissioningBackdateDto } from '../common/commissioning-backdate.dto';

const MAX_DAYS = 365;
const MAX_HOURS = 8760;

/** Body of POST /work-reminder-policies: every timing of the plant's work and downtime reminders (decision 26). */
export class WorkReminderPolicyCreateDto extends CommissioningBackdateDto {
  @ApiProperty({
    minimum: 1,
    maximum: MAX_DAYS,
    description:
      'An RCA action or task is reminded as due this many days before its due date',
  })
  @IsInt()
  @Min(1)
  @Max(MAX_DAYS)
  dueLeadDays: number;

  @ApiProperty({
    minimum: 1,
    maximum: MAX_DAYS,
    description:
      'Overdue this many days → the case team lead or task assigner is told too',
  })
  @IsInt()
  @Min(1)
  @Max(MAX_DAYS)
  overdueEscalateDays: number;

  @ApiProperty({
    minimum: 1,
    maximum: MAX_HOURS,
    description:
      'An uncoded unplanned stop that ended this many hours ago is reminded to the unit’s operators and production engineers',
  })
  @IsInt()
  @Min(1)
  @Max(MAX_HOURS)
  uncodedAgeHours: number;

  @ApiProperty({
    minimum: 1,
    maximum: MAX_HOURS,
    description:
      'The uncoded-stop reminder escalates after this many hours; after uncodedAgeHours (else 422 INVALID_POLICY)',
  })
  @IsInt()
  @Min(1)
  @Max(MAX_HOURS)
  uncodedEscalateHours: number;

  @ApiProperty({
    minimum: 1,
    maximum: MAX_HOURS,
    description:
      'An open unplanned stop running this many hours is a long stop: production engineering and plant management of the unit are told',
  })
  @IsInt()
  @Min(1)
  @Max(MAX_HOURS)
  longStopHours: number;

  @ApiProperty({
    minimum: 1,
    maximum: MAX_HOURS,
    description:
      'The long-stop reminder escalates after this many hours; after longStopHours (else 422 INVALID_POLICY)',
  })
  @IsInt()
  @Min(1)
  @Max(MAX_HOURS)
  longStopEscalateHours: number;

  @ApiPropertyOptional({
    maxLength: 2000,
    description: 'Why this version (shown in the version history)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

/** The reminder timings the create DTO edits, picked from a policy or a request. */
export function editableWorkReminders(
  source: WorkReminderPolicy,
): WorkReminderPolicy {
  return {
    dueLeadDays: source.dueLeadDays,
    overdueEscalateDays: source.overdueEscalateDays,
    uncodedAgeHours: source.uncodedAgeHours,
    uncodedEscalateHours: source.uncodedEscalateHours,
    longStopHours: source.longStopHours,
    longStopEscalateHours: source.longStopEscalateHours,
  };
}
