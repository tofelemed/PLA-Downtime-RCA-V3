import type { ProductionEventView } from '@/api/v2/types/events';
import { statementDayHref } from '@/features/pla-analytics/model/statement-day';

/** Why "View accounting" is not offered for an event without a period. */
export const NO_ACCOUNTING_PERIOD = 'No accounting period covers this event yet';

/**
 * "View accounting" (owner 13 Dec 2026): the accounting page of the event's production day for its unit, with the way
 * back to the event; null while no period covers the event.
 */
export function accountingHrefOf(event: Pick<ProductionEventView, 'id' | 'unitId' | 'accountingPeriod'>): string | null {
  const period = event.accountingPeriod;
  if (!period) return null;
  return statementDayHref(period.localDate, `?source=event:${event.id}`, { unitIds: [event.unitId], approvedOnly: false });
}
