import type { ConnectionView } from '@/api/v2/types/integrations';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { ToneBadge } from '../components/tone-badge';
import type { MqttSubscription } from './hooks/use-mqtt-subscription';
import { useSubscriptionActions } from './hooks/use-subscription-actions';
import { subscriptionNotices } from './model/subscription-notices';
import { SubscriptionActionDetails, SubscriptionCommands } from './subscription-actions';
import { useAgo } from './hooks/use-ago';
import { SubscriptionFacts } from './subscription-facts';

export interface SubscriptionStatusProps {
  connection: ConnectionView;
  subscription: MqttSubscription;
  timezone: string;
}

/** The card's one "!": why it failed or is disconnected, a persist failure, a pending restart, the job's error. */
function Notices({ connection, subscription }: Omit<SubscriptionStatusProps, 'timezone'>) {
  const notices = subscriptionNotices(connection, subscription);
  if (notices.lines.length === 0) return null;
  return <WarnGlyph text={notices.lines} tone={notices.danger ? 'danger' : 'warning'} testId="mqtt-notice" />;
}

/**
 * The card "Subscription" (owner 12 and 14 Dec 2026): the status badge beside the title, its one "!" and the job
 * commands at the right end of the head, then the last PLA and downtime message and the received and rejected counts as
 * label/value rows. A client that receives but cannot persist reads so in the badge and the "!" (PLA check C2).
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
      <Section
        framed
        title="Subscription"
        titleAside={badge}
        notices={<Notices connection={connection} subscription={subscription} />}
        actions={<SubscriptionCommands job={job} state={actions} />}
      >
        <SubscriptionFacts connection={connection} subscription={subscription} ago={ago} />
        <SubscriptionActionDetails job={job} timezone={timezone} state={actions} />
      </Section>
    </div>
  );
}
