import { KpiTile, type KpiDrill } from '@/features/pla-analytics/dashboard/kpi-tile';
import { IntegrationCard } from '../components/integration-card';
import { connectionPath } from '../paths';
import { COUNTER_KEYS, type CounterKey, type MqttHealthView } from './model/mqtt-health';
import { COUNTERS_HELP } from './model/subscription-help';

const LABELS: Record<CounterKey, string> = {
  received: 'Received',
  accepted: 'Accepted',
  duplicate: 'Duplicate',
  stale: 'Stale',
  conflict: 'Conflict',
  quarantined: 'Rejected at decode',
  quarantined_open: 'Quarantined (open)',
  parked: 'Parked (open)',
};

/** The two counts of open items list them on this connection's Quarantine tab; the others keep no rows (ruling 16). */
const DRILL_NAMES: Partial<Record<CounterKey, string>> = {
  quarantined_open: 'List the open quarantined items',
  parked: 'List the parked items',
};

function drillOf(key: CounterKey, connectionId: string | undefined): KpiDrill | undefined {
  const name = DRILL_NAMES[key];
  if (!name || !connectionId) return undefined;
  return { to: connectionPath(connectionId, 'quarantine'), label: 'List', name, inPage: true };
}

export interface SubscriptionCountersProps {
  health: MqttHealthView;
  /** opt-in: the two open counts drill to this connection's Quarantine tab */
  connectionId?: string;
}

/**
 * The card "Counters" (page 56 ruling 16): eight shared tiles, values neutral, one row of eight on a wide screen and
 * four columns on a phone. Counted since the data intake last restarted; the two open counts list their items.
 */
export function SubscriptionCounters({ health, connectionId }: SubscriptionCountersProps) {
  return (
    <IntegrationCard title="Counters" help={COUNTERS_HELP}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8" role="list" aria-label="Subscription counters since the data intake last restarted" data-testid="mqtt-counters">
        {COUNTER_KEYS.map((key) => (
          <div key={key} role="listitem" data-counter={key}>
            <KpiTile spec={{ title: LABELS[key] }} value={health.counters[key]} testId={`mqtt-counter-${key}`} drill={drillOf(key, connectionId)} stacked />
          </div>
        ))}
      </div>
    </IntegrationCard>
  );
}
