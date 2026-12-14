import { Link } from 'react-router-dom';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { RecordFacts } from '@/features/master-data/plant-equipment/record-facts';
import { NumberText } from '@/features/ux-kit/number-text';
import { rejectedMessagesPath } from '../paths';
import { lastMessageAt, type Ago } from './hooks/use-ago';
import type { MqttSubscription } from './hooks/use-mqtt-subscription';
import { rejectedOpenOf } from './model/mqtt-health';

export interface SubscriptionFactsProps {
  connection: ConnectionView;
  subscription: MqttSubscription;
  ago: Ago;
}

const RECEIVED_RULE = 'Messages received since the data intake last restarted.';
const REJECTED_RULE = 'Open rejected messages of this connection, parked ones included.';

/** The open rejected messages, the number opening them on Rejected messages filtered to this connection. */
function RejectedValue({ connection, subscription }: Pick<SubscriptionFactsProps, 'connection' | 'subscription'>) {
  return (
    <span data-testid="mqtt-rejected" title={REJECTED_RULE}>
      <Link to={rejectedMessagesPath(connection.id)} aria-label="List the open rejected messages of this connection" className="text-primary hover:underline" data-testid="mqtt-rejected-link">
        <NumberText value={rejectedOpenOf(subscription.health)} />
      </Link>
    </span>
  );
}

/**
 * The subscription's facts as label/value rows (owner 14 Dec 2026): the last PLA and downtime message (stored, kept
 * across restarts), how many messages arrived since the data intake last restarted, and how many rejected messages of
 * this connection are open; their rules on hover.
 */
export function SubscriptionFacts({ connection, subscription, ago }: SubscriptionFactsProps) {
  return (
    <RecordFacts
      oneColumn
      testId="mqtt-facts"
      facts={[
        { label: 'Last PLA message', value: <span data-testid="mqtt-last-pla">{ago(lastMessageAt(connection, 'pla_declared'), 'None received')}</span> },
        { label: 'Last downtime message', value: <span data-testid="mqtt-last-downtime">{ago(lastMessageAt(connection, 'downtime_stop'), 'None received')}</span> },
        { label: 'Received', value: <span data-testid="mqtt-received" title={RECEIVED_RULE}><NumberText value={subscription.health.counters.received} /></span> },
        { label: 'Rejected, open', value: <RejectedValue connection={connection} subscription={subscription} /> },
      ]}
    />
  );
}
