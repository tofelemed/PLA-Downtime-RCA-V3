import { applyDecorators } from '@nestjs/common';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  Max,
  Min,
} from 'class-validator';

/**
 * A plant's weekend days (Task 1.6, A19): distinct ISO weekdays (1 = Monday … 7 = Sunday) that leave at least
 * one working day; an empty list (no weekend) is allowed. Optionality is the caller's (`@IsOptional()`).
 */
export function IsWeekendDays(): PropertyDecorator {
  return applyDecorators(
    IsArray(),
    ArrayMaxSize(6),
    IsInt({ each: true }),
    Min(1, { each: true }),
    Max(7, { each: true }),
    ArrayUnique(),
  );
}

export const WEEKEND_DAYS_DESCRIPTION =
  'Weekend days, ISO 1 = Monday … 7 = Sunday; chosen at creation, editable in Plant settings';
