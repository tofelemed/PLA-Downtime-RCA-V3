import { BadRequestException } from '@nestjs/common';
import { WeekStart } from '../domain/calendar/week-start';

/** The plant fields of `POST /auth/register`: a plant name, and the week settings of a plant it creates. */
export interface RegisterPlantFields {
  tenantName?: string;
  weekStart?: WeekStart;
  weekendDays?: number[];
}

/**
 * The week start and weekend days of a plant created by registration (Task 1.6, controller ruling 29 Nov):
 * required, as on `POST /v2/tenants`, never defaulted; 400 PLANT_WEEK_SETTINGS_REQUIRED names both fields.
 */
export function newPlantWeekSettings(fields: RegisterPlantFields): {
  weekStart: WeekStart;
  weekendDays: number[];
} {
  const { weekStart, weekendDays } = fields;
  if (!weekStart || !weekendDays) {
    throw new BadRequestException({
      code: 'PLANT_WEEK_SETTINGS_REQUIRED',
      message:
        'Creating a plant needs its first day of the week (weekStart) and its weekend days (weekendDays)',
      details: { fields: ['weekStart', 'weekendDays'] },
    });
  }
  return { weekStart, weekendDays: [...weekendDays].sort((a, b) => a - b) };
}
