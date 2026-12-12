import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { NumberText } from '@/features/ux-kit/number-text';
import { rejectedMessagesPath } from '../paths';
import { lastMessageAt, type Ago } from './hooks/use-ago';
import type { MqttSubscription } from './hooks/use-mqtt-subscription';
import { rejectedOpenOf } from './model/mqtt-health';

function Fact({ label, testId, children }: { label: string; testId?: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words" data-testid={testId}>
        {children}
      </dd>
    </div>
  );
}

export interface SubscriptionFactsProps {
  connection: ConnectionView;
  subscription: MqttSubscription;
  ago: Ago;
}

/**
 * The four facts: the last PLA and downtime message (stored, kept across restarts), how many messages arrived since the
 * data intake last restarted, and how many rejected messages of this connection are open, with a link to them.
 */
export function SubscriptionFacts({ connection, subscription, ago }: SubscriptionFactsProps) {
  const { health } = subscription;
  return (
    <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4" aria-label="Subscription facts">
      <Fact label="Last PLA message" testId="mqtt-last-pla">
        {ago(lastMessageAt(connection, 'pla_declared'), 'None received')}
      </Fact>
      <Fact label="Last downtime message" testId="mqtt-last-downtime">
        {ago(lastMessageAt(connection, 'downtime_stop'), 'None received')}
      </Fact>
      <Fact label="Received since the data intake last restarted" testId="mqtt-received">
        <NumberText value={health.counters.received} />
      </Fact>
      <Fact label="Rejected, still open" testId="mqtt-rejected">
        <NumberText value={rejectedOpenOf(health)} />{' '}
        <Link to={rejectedMessagesPath(connection.id)} aria-label="List the open rejected messages of this connection" className="text-xs underline underline-offset-2" data-testid="mqtt-rejected-link">
          List
        </Link>
      </Fact>
    </dl>
  );
}
