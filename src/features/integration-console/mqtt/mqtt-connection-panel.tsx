import type { ConnectionView } from '@/api/v2/types/integrations';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ConnectionFootStrip, ConnectionTabRow } from '../connections/connection-tab-row';
import { connectionTabs, MQTT_TAB_DEFS } from '../connections/connection-tabs';
import { useConsoleSession } from '../hooks/use-console-session';
import { useUrlParam } from '../hooks/use-url-param';
import { QuarantineInbox } from '../quarantine/quarantine-inbox';
import { SignalsPanel } from '../signals/signals-panel';
import { useMqttSubscription } from './hooks/use-mqtt-subscription';
import { MqttSetupPanel } from './mqtt-setup-panel';
import { MqttTestPanel } from './mqtt-test-panel';
import { feedsOfEndpoint } from './model/feeds';
import { ProfileEditor } from './profile-editor';
import { SubscriptionCounters } from './subscription-counters';
import { SubscriptionStatus } from './subscription-status';

export interface MqttConnectionPanelProps {
  connection: ConnectionView;
  timezone: string;
}

const TABS = ['subscription', 'quarantine', 'profile', 'signals', 'setup'] as const;
type MqttTab = (typeof TABS)[number];

function SubscriptionTab({ connection, timezone }: MqttConnectionPanelProps) {
  const { canWriteIntegration } = useCapabilities();
  const session = useConsoleSession();
  const subscription = useMqttSubscription(connection.id, connection.isActive);
  return (
    <div className="space-y-4">
      <DataState state={dataStateOf(subscription)} error={subscription.error}>
        <SubscriptionStatus connection={connection} subscription={subscription} timezone={timezone} />
        <SubscriptionCounters health={subscription.health} connectionId={connection.id} />
      </DataState>
      {canWriteIntegration && <MqttTestPanel connection={connection} last={session.testOf(connection.id)} timezone={timezone} onTested={(result) => session.recordTest(connection.id, result)} />}
    </div>
  );
}

/**
 * MQTT panel of one connection (plan 1.8 WP3 step 5, design §8; page 56 ruling 7): the tabs in work order —
 * Subscription (live health with its commands, counters, the connection test), Quarantine, Message profile, Signals,
 * Setup readiness — as links with the foot strip. An old `?tab=production-loss-events` opens Subscription; its link is
 * at the band's far end.
 */
export function MqttConnectionPanel({ connection, timezone }: MqttConnectionPanelProps) {
  const { canWriteIntegration } = useCapabilities();
  const feeds = feedsOfEndpoint(connection.endpointConfig);
  const tabs = connectionTabs(connection.id, MQTT_TAB_DEFS, canWriteIntegration);
  const [tab] = useUrlParam<MqttTab>('tab', TABS, 'subscription');
  return (
    <div className="space-y-4">
      <ConnectionTabRow tabs={tabs} current={tab} />
      {tab === 'subscription' && <SubscriptionTab connection={connection} timezone={timezone} />}
      {tab === 'quarantine' && <QuarantineInbox timezone={timezone} connectionId={connection.id} />}
      {tab === 'profile' && <ProfileEditor connection={connection} />}
      {tab === 'signals' && <SignalsPanel connectionId={connection.id} timezone={timezone} allowBackfill={false} />}
      {tab === 'setup' && <MqttSetupPanel connectionId={connection.id} timezone={timezone} feeds={feeds} />}
      <ConnectionFootStrip tabs={tabs} current={tab} />
    </div>
  );
}
