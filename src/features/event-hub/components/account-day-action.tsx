import { useRequestCadence } from '@/api/v2/queries/unit-cadence';
import type { EventReviewItemView, ProductionEventView } from '@/api/v2/types/events';
import type { CreateUnitCadenceBody } from '@/api/v2/types/unit-cadence';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { addCalendarDays } from '@/lib/dates';
import { CommandError } from './command-error';

export type AccountDayEvent = Pick<ProductionEventView, 'id' | 'unitId' | 'productionDate' | 'shiftName' | 'eventId'>;

export interface AccountDayActionProps {
  item: EventReviewItemView;
  event: AccountDayEvent;
}

/** The cadence request that makes the event fit its date: per day for a daily total, per shift for a shift total. */
function accountDayBody(item: EventReviewItemView, event: AccountDayEvent & { productionDate: string }): CreateUnitCadenceBody {
  const perDay = !event.shiftName;
  const total = perDay ? 'a daily total' : 'a shift total';
  return {
    unitId: event.unitId,
    fromDate: event.productionDate,
    grain: perDay ? 'day' : 'shift',
    untilDate: addCalendarDays(event.productionDate, 1),
    reason: `Account ${event.productionDate} per ${perDay ? 'day' : 'shift'}: ${event.eventId ?? event.id} is ${total}`,
    reviewItemId: item.id,
  };
}

/**
 * "Account this day per day / per shift" (P4 4.7, R2): on an open `declared_grain_mismatch` item a loss accounting
 * writer asks for the date's PLA cadence to follow the message; a second person approves it under Approvals.
 */
export function AccountDayAction({ item, event }: AccountDayActionProps) {
  const { canEditLossAccounting } = useCapabilities();
  const request = useRequestCadence();
  const { productionDate } = event;
  if (!canEditLossAccounting || item.state !== 'open' || item.kind !== 'declared_grain_mismatch' || !productionDate) return null;
  if (request.isSuccess) {
    return <p className="text-sm text-muted-foreground" role="status">Waiting for a second person to approve</p>;
  }
  const label = event.shiftName ? 'Account this day per shift' : 'Account this day per day';
  const submit = () => void request.submit(accountDayBody(item, { ...event, productionDate })).catch(() => undefined);
  return (
    <div className="space-y-2">
      <CommandError error={request.error} />
      <Button size="sm" variant="secondary" disabled={request.isPending} onClick={submit}>
        {label}
      </Button>
    </div>
  );
}
