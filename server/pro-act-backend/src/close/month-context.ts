import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  financialMonth,
  FinancialMonth,
  monthOfDate,
} from '../domain/close/financial-month';
import {
  closeDeadlines,
  CloseDeadlines,
} from '../domain/close/month-close-machine';
import { MonthClosePolicy } from '../domain/close/month-close-policy';
import { resolveMonthKey } from '../domain/close/month-key';
import { loadPlantClock } from '../calendar/plant-clock.service';
import { PlantClock } from '../domain/time/plant-clock';
import {
  endOfLocalDay,
  plantCloseCalendar,
  PlantCloseCalendar,
} from './close-calendar';
import { MonthClose } from './entities/month-close.entity';
import {
  PolicyInForce,
  WorkflowPoliciesService,
} from './workflow-policies.service';

/** Everything a month close step or view needs about its month. */
export interface MonthContext {
  tenantId: string;
  month: FinancialMonth;
  policy: PolicyInForce<MonthClosePolicy>;
  row: MonthClose | null;
  calendar: PlantCloseCalendar;
  /** the plant clock, loaded once per context (A25): production days of the month and its end */
  clock: PlantClock;
  deadlines: CloseDeadlines;
  dueAt: { quantities: Date; finance: Date };
}

/** `current` = the month containing the production day of `now` (Task 1.7: 03:00 before a 06:00 start is yesterday). */
export type MonthSelector = { key: string } | 'current';

function monthFor(
  input: { selector: MonthSelector; now: Date },
  clock: PlantClock,
): FinancialMonth {
  const { selector, now } = input;
  const calendar = clock.settings.calendarSystem;
  if (selector !== 'current') {
    const resolved = resolveMonthKey(selector.key, calendar);
    if (!resolved.ok) {
      throw new UnprocessableEntityException({
        code: resolved.code,
        message: resolved.message,
        details: { calendar, overlaps: resolved.overlaps },
      });
    }
    return financialMonth(resolved.key, calendar);
  }
  return monthOfDate(clock.operationalDateAt(now), calendar);
}

/** The month a stored row was acted on (its calendar and dates win over a later version). */
function monthOfRow(row: MonthClose): FinancialMonth {
  return {
    calendar: row.calendar as FinancialMonth['calendar'],
    key: row.monthKey,
    firstDate: row.firstDate,
    endDate: row.endDate,
  };
}

/**
 * The month of a selector in the plant's month calendar, under the `month_close` version in force now; once a
 * month was acted on, the version and dates stored on its row win (a closed month keeps its stored calendar).
 * The plant clock is loaded once (A25): its month calendar names the month, its zone (Task 1.4) sets the
 * deadlines; the weekend days are the row's snapshot once the month was acted on, else the plant's (Task 1.6,
 * 1.9 review fix), so a weekend edit moves only the deadlines of months without a row; its production day names
 * the `current` month (Task 1.7). A plant without a zone throws PLANT_TIMEZONE_MISSING,
 * `current` without a published calendar NO_PUBLISHED_CALENDAR.
 */
export async function loadMonthContext(
  manager: EntityManager,
  policies: WorkflowPoliciesService,
  input: { tenantId: string; selector: MonthSelector; now: Date },
): Promise<MonthContext> {
  const { tenantId, now } = input;
  const clock = await loadPlantClock(manager, tenantId);
  const inForce = await policies.monthClose(manager, tenantId, now);
  const candidate = monthFor(input, clock);
  const row = await manager.findOneBy(MonthClose, {
    tenantId,
    firstDate: candidate.firstDate,
  });
  const policy = row
    ? await policies.monthCloseVersion(manager, row.policyId)
    : inForce;
  const month = row ? monthOfRow(row) : candidate;
  const calendar = await plantCloseCalendar(manager, tenantId, {
    from: month.endDate,
    clock,
    weekendDays: row?.weekendDays ?? null,
  });
  const deadlines = closeDeadlines(month, policy.policy, calendar.working);
  return {
    tenantId,
    month,
    policy,
    row,
    calendar,
    clock,
    deadlines,
    dueAt: dueAtOf(deadlines, calendar.timezone),
  };
}

/** The ends of the two due days in the plant zone. */
function dueAtOf(
  deadlines: CloseDeadlines,
  timezone: string,
): MonthContext['dueAt'] {
  return {
    quantities: endOfLocalDay(deadlines.quantitiesDue, timezone),
    finance: endOfLocalDay(deadlines.financeDue, timezone),
  };
}
