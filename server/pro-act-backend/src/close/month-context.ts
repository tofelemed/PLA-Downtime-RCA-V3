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
import {
  defaultSiteOf,
  endOfLocalDay,
  localDateOf,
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
  deadlines: CloseDeadlines;
  dueAt: { quantities: Date; finance: Date };
}

/** `current` = the month containing the plant-local date of `now`. */
export type MonthSelector = { key: string } | 'current';

async function monthFor(
  manager: EntityManager,
  tenantId: string,
  selector: MonthSelector,
  policy: MonthClosePolicy,
  now: Date,
): Promise<FinancialMonth> {
  const calendar = policy.financialCalendar;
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
  const site = await defaultSiteOf(manager, tenantId);
  return monthOfDate(localDateOf(now, site?.timezone ?? 'UTC'), calendar);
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
 * The month of a selector under the `month_close` version in force now; once a month was acted on, the
 * version and dates stored on its row win (its deadlines do not move with a later version). The zone of the
 * deadlines is the plant clock's (Task 1.4); a plant without one throws PLANT_TIMEZONE_MISSING.
 */
export async function loadMonthContext(
  manager: EntityManager,
  policies: WorkflowPoliciesService,
  input: { tenantId: string; selector: MonthSelector; now: Date },
): Promise<MonthContext> {
  const { tenantId, now } = input;
  const inForce = await policies.monthClose(manager, tenantId, now);
  const candidate = await monthFor(
    manager,
    tenantId,
    input.selector,
    inForce.policy,
    now,
  );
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
    weekendDays: policy.policy.weekendDays,
    clock: await loadPlantClock(manager, tenantId),
  });
  const deadlines = closeDeadlines(month, policy.policy, calendar.working);
  return {
    tenantId,
    month,
    policy,
    row,
    calendar,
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
