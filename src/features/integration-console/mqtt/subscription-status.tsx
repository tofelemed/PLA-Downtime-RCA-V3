import type { ConnectionView } from '@/api/v2/types/integrations';
import { IntegrationCard } from '../components/integration-card';
import { ToneBadge } from '../components/tone-badge';
import type { MqttSubscription } from './hooks/use-mqtt-subscription';
import { useSubscriptionActions } from './hooks/use-subscription-actions';
import { SUBSCRIPTION_HELP } from './model/subscription-help';
import { SubscriptionActionDetails, SubscriptionCommands } from './subscription-actions';
import { useAgo, type Ago } from './hooks/use-ago';
import { SubscriptionFacts } from './subscription-facts';

export interface SubscriptionStatusProps {
  connection: ConnectionView;
  subscription: MqttSubscription;
  timezone: string;
}

/**
 * The card "Subscription" (owner decision 12 Dec 2026): the status badge beside the title, Pause / Resume and the other
 * job commands in the head, the status detail and a pending restart under it, the persist failure kept on screen, then
 * the last PLA and downtime message and the received and rejected counts.
 */
export function SubscriptionStatus({ connection, subscription, timezone }: SubscriptionStatusProps) {
  const { job, status, now } = subscription;
  const ago = useAgo(timezone, now);
  const actions = useSubscriptionActions();
  const badge = (
    <ToneBadge tone={status.tone} testId="mqtt-status-badge">
      {status.label}
    </ToneBadge>
  );
  return (
    <div data-testid="mqtt-status" data-status={status.status} data-job-state={job?.state ?? 'none'}>
      <IntegrationCard title="Subscription" titleAside={badge} actions={<SubscriptionCommands job={job} state={actions} />} help={SUBSCRIPTION_HELP}>
        <StatusMarks connection={connection} subscription={subscription} />
        <PersistFailure subscription={subscription} ago={ago} />
        <SubscriptionFacts connection={connection} subscription={subscription} ago={ago} />
        <SubscriptionActionDetails job={job} timezone={timezone} state={actions} />
      </IntegrationCard>
    </div>
  );
}

/** A client that receives but cannot persist stays on screen, never only in the help (PLA check C2). */
function PersistFailure({ subscription, ago }: { subscription: MqttSubscription; ago: Ago }) {
  const failed = subscription.health.persistFailed;
  if (!failed) return null;
  return (
    <div className="rounded-md border border-danger/40 bg-danger/10 p-3 text-xs" data-testid="mqtt-persist-failure">
      <p className="font-semibold text-danger">Persist failed</p>
      <p className="mt-1 break-words">
        {ago(failed.at)} — {failed.error}
      </p>
    </div>
  );
}

type MarksProps = Pick<SubscriptionStatusProps, 'connection' | 'subscription'>;

/** A pending restart: the settings were saved after the subscription started, so they do not apply yet. */
function RestartPending({ connection, subscription }: MarksProps) {
  const { job, health } = subscription;
  if (job === null || health.configVersion === null || health.configVersion === connection.configVersion) return null;
  return (
    <ToneBadge tone="busy" testId="mqtt-restart-pending">
      Restart pending: the saved settings apply after the subscription restarts
    </ToneBadge>
  );
}

/** The status detail (why it failed or is disconnected) and a pending restart, under the head. */
function StatusMarks({ connection, subscription }: MarksProps) {
  const { detail } = subscription.status;
  return (
    <div className="space-y-2 empty:hidden">
      <RestartPending connection={connection} subscription={subscription} />
      {detail && <p className="break-words text-xs text-danger">{detail}</p>}
    </div>
  );
}
