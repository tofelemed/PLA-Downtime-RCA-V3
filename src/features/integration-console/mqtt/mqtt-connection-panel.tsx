import type { ConnectionView } from '@/api/v2/types/integrations';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useConsoleSession } from '../hooks/use-console-session';
import { useMqttSubscription } from './hooks/use-mqtt-subscription';
import { MqttTestPanel } from './mqtt-test-panel';
import { SubscriptionStatus } from './subscription-status';

export interface MqttConnectionPanelProps {
  connection: ConnectionView;
  timezone: string;
}

/**
 * MQTT panel of one connection (owner decision 12 Dec 2026): one card stack without tabs — the subscription (status,
 * commands, last PLA and downtime message, received and rejected counts) and, for writers, the connection test. An old
 * `?tab=…` link opens the same page.
 */
export function MqttConnectionPanel({ connection, timezone }: MqttConnectionPanelProps) {
  const { canWriteIntegration } = useCapabilities();
  const session = useConsoleSession();
  const subscription = useMqttSubscription(connection.id, connection.isActive);
  return (
    <div className="space-y-4">
      <DataState state={dataStateOf(subscription)} error={subscription.error}>
        <SubscriptionStatus connection={connection} subscription={subscription} timezone={timezone} />
      </DataState>
      {canWriteIntegration && <MqttTestPanel connection={connection} last={session.testOf(connection.id)} timezone={timezone} onTested={(result) => session.recordTest(connection.id, result)} />}
    </div>
  );
}
