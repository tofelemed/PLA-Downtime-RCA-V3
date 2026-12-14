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
 * The OT connection's cards in the page's bento grid (owner 12 and 14 Dec 2026, no tabs): the subscription (status,
 * commands, last PLA and downtime message, received and rejected counts) beside the facts and, for writers, the
 * connection test across the row. An old `?tab=…` link opens the same page.
 */
export function MqttConnectionPanel({ connection, timezone }: MqttConnectionPanelProps) {
  const { canWriteIntegration } = useCapabilities();
  const session = useConsoleSession();
  const subscription = useMqttSubscription(connection.id, connection.isActive);
  return (
    <>
      <DataState state={dataStateOf(subscription)} error={subscription.error}>
        <SubscriptionStatus connection={connection} subscription={subscription} timezone={timezone} />
      </DataState>
      {canWriteIntegration && (
        <div className="lg:col-span-2">
          <MqttTestPanel connection={connection} last={session.testOf(connection.id)} timezone={timezone} onTested={(result) => session.recordTest(connection.id, result)} />
        </div>
      )}
    </>
  );
}
