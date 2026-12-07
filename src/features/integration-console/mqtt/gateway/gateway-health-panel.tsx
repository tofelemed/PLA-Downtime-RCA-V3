import { useGatewayHealth } from '@/api/v2/queries/gateway';
import type { GatewayAlertView, GatewayStateView } from '@/api/v2/types/gateway';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useCalendarPreference } from '@/lib/dates';
import { IntegrationCard } from '../../components/integration-card';
import { alertText, dateTimeOf, gatewayStateText, type HealthClock } from '../model/gateway-health-text';
import { ArrivalsTable, PointIssuesTable } from './gateway-health-tables';

const HELP = {
  eyebrow: 'Connection',
  title: 'About gateway health',
  sections: [
    { heading: 'Gateways', text: 'Each gateway sends a heartbeat. It counts as offline when it says so, or when no heartbeat arrives for three heartbeat intervals. Refreshed every 30 seconds.' },
    { heading: 'Alerts', text: 'A shift of a PLA unit with no declaration, or a declaration still DETECTED, after the due minutes set on the connection.' },
  ],
};

function GatewayLine({ gateway, clock }: { gateway: GatewayStateView; clock: HealthClock }) {
  const { number } = useNumberFormat();
  return (
    <li className="flex flex-wrap items-center gap-2 text-sm" data-testid="gateway-state">
      <code>{gateway.gatewayId}</code>
      <StatusBadge tone={gateway.offline ? 'danger' : 'success'}>{gatewayStateText(gateway, clock)}</StatusBadge>
      <span className="text-muted-foreground">
        Last heartbeat {dateTimeOf(gateway.receivedAt, clock)} · PI {gateway.piConnected === null ? 'not reported' : gateway.piConnected ? 'connected' : 'disconnected'} · Buffered{' '}
        {gateway.bufferedMessages === null ? 'not reported' : number(gateway.bufferedMessages)}
      </span>
    </li>
  );
}

function AlertList({ alerts, clock }: { alerts: readonly GatewayAlertView[]; clock: HealthClock }) {
  if (alerts.length === 0) return <p className="text-sm text-muted-foreground">No open feed alerts.</p>;
  return (
    <ul className="space-y-1" data-testid="gateway-alerts">
      {alerts.map((alert) => (
        <li key={`${alert.kind}:${alert.unitCode}:${alert.productionDate ?? ''}:${alert.shiftName ?? ''}`} className="flex flex-wrap items-center gap-2 text-sm">
          <StatusBadge tone="warning">Open</StatusBadge>
          <span>{alertText(alert, clock)}</span>
          <span className="text-muted-foreground">(due {dateTimeOf(alert.dueAt, clock)})</span>
        </li>
      ))}
    </ul>
  );
}

/** The Gateway health tab (P3 3.10, I15): gateways, open alerts, the newest arrivals and the points that need a signal. */
export function GatewayHealthPanel({ connectionId, timezone }: { connectionId: string; timezone: string }) {
  const health = useGatewayHealth(connectionId);
  const clock: HealthClock = { timeZone: timezone, preference: useCalendarPreference() };
  const data = health.data;
  return (
    <div className="space-y-4">
      <IntegrationCard title="Gateway health" help={HELP} testId="gateway-health">
        <DataState state={dataStateOf(health)} error={health.error} onRetry={() => void health.refetch()}>
          {data && data.gateways.length === 0 && <p className="text-sm text-muted-foreground">Not reported: no heartbeat has arrived from a gateway.</p>}
          {data && data.gateways.length > 0 && (
            <ul className="space-y-1">
              {data.gateways.map((gateway) => (
                <GatewayLine key={gateway.gatewayId} gateway={gateway} clock={clock} />
              ))}
            </ul>
          )}
          {data && <AlertList alerts={data.alerts} clock={clock} />}
        </DataState>
      </IntegrationCard>
      {data && (
        <IntegrationCard title="Arrivals">
          <ArrivalsTable rows={data.arrivals} clock={clock} />
        </IntegrationCard>
      )}
      {data && (
        <IntegrationCard title="Measurement points that need a signal">
          <PointIssuesTable rows={data.pointIssues} clock={clock} />
        </IntegrationCard>
      )}
    </div>
  );
}
