import { useState } from 'react';
import { useOlderGatewayAlerts } from '@/api/v2/queries/gateway';
import type { GatewayAlertView } from '@/api/v2/types/gateway';
import { Button } from '@/features/ux-kit/controls/button';
import { InlineError } from '@/features/ux-kit/errors';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { alertText, dateTimeOf, type HealthClock } from '../model/gateway-health-text';

function AlertLine({ alert, clock }: { alert: GatewayAlertView; clock: HealthClock }) {
  return (
    <li className="flex flex-wrap items-center gap-2 text-sm">
      <StatusBadge tone="warning">Open</StatusBadge>
      <span>{alertText(alert, clock)}</span>
      <span className="text-muted-foreground">(due {dateTimeOf(alert.dueAt, clock)})</span>
    </li>
  );
}

const keyOf = (alert: GatewayAlertView) => `${alert.kind}:${alert.unitCode}:${alert.productionDate ?? ''}:${alert.shiftName ?? ''}:${alert.raisedAt}`;

interface AlertListProps {
  connectionId: string;
  alerts: readonly GatewayAlertView[];
  nextCursor: string | null;
  clock: HealthClock;
}

/** Open feed alerts, newest raised first: the health read's first page, older pages on request (P3 fix wave). */
export function GatewayAlertList({ connectionId, alerts, nextCursor, clock }: AlertListProps) {
  const [showOlder, setShowOlder] = useState(false);
  const older = useOlderGatewayAlerts(connectionId, nextCursor, showOlder);
  if (alerts.length === 0) return <p className="text-sm text-muted-foreground">No open feed alerts.</p>;
  const olderAlerts = showOlder ? (older.data?.pages.flatMap((page) => page.items) ?? []) : [];
  const more = showOlder ? older.hasNextPage : Boolean(nextCursor);
  const loadMore = () => (showOlder ? void older.fetchNextPage() : setShowOlder(true));
  return (
    <div className="space-y-2">
      <ul className="space-y-1" data-testid="gateway-alerts">
        {[...alerts, ...olderAlerts].map((alert) => (
          <AlertLine key={keyOf(alert)} alert={alert} clock={clock} />
        ))}
      </ul>
      {older.error && <InlineError error={older.error} />}
      {more && (
        <Button variant="outline" size="sm" onClick={loadMore} disabled={older.isFetching}>
          Show older alerts
        </Button>
      )}
    </div>
  );
}
