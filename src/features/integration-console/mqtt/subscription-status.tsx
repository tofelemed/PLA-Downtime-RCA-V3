import type { ReactNode } from 'react';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { DurationText } from '@/features/ux-kit/duration-text';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { JOB_STATE_LABELS, labelOf } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { IntegrationCard } from '../components/integration-card';
import { ToneBadge } from '../components/tone-badge';
import type { MqttSubscription } from './hooks/use-mqtt-subscription';
import { secondsSince } from './model/mqtt-health';
import { SUBSCRIPTION_HELP } from './model/subscription-help';
import { useSubscriptionActions } from './hooks/use-subscription-actions';
import { SubscriptionActionDetails, SubscriptionCommands } from './subscription-actions';

export interface SubscriptionStatusProps {
  connection: ConnectionView;
  subscription: MqttSubscription;
  timezone: string;
}

/** QA L24: the persist fact restarts with the data intake; the last observation is stored. */
const SINCE_RESTART_NONE = 'none since the data intake last restarted';

/**
 * Role check #9: the last message as the connection list shows it (`feed.since`: the live last message or the newest
 * stored delivery, whichever is later); the live value alone when the server sent no feed.
 */
function lastMessageOf(connection: ConnectionView, subscription: MqttSubscription): string | null {
  if (connection.feed === undefined) return subscription.health.lastMessageAt;
  return connection.feed?.since ?? null;
}
const yesNo = (value: boolean | null) => (value === null ? 'unknown' : value ? 'yes' : 'no');

type Ago = (iso: string | null, none?: string) => ReactNode;

/** "28 Oct 19:40 (3 min ago)", or "… ahead of the Traverse Forge clock" for a time after now (page 56 ruling 13). */
function useAgo(timezone: string, now: number): Ago {
  const { shortDateTime } = useShortForms(timezone);
  return (iso, none = 'never') => {
    const seconds = secondsSince(iso, now);
    if (seconds === null) return none;
    const when = <time dateTime={iso ?? undefined}>{shortDateTime(iso)}</time>;
    if (seconds >= 0) return <>{when} (<DurationText seconds={seconds} /> ago)</>;
    return <>{when} (<DurationText seconds={-seconds} /> ahead of the Traverse Forge clock)</>;
  };
}

/**
 * The card "Subscription health" (page 56 rulings 8, 13, C16): the status badge beside the title, the job commands in
 * the head, the persist failure kept on screen, the six facts and the technical details on request.
 */
export function SubscriptionStatus({ connection, subscription, timezone }: SubscriptionStatusProps) {
  const { job, status, now } = subscription;
  const ago = useAgo(timezone, now);
  const actions = useSubscriptionActions();
  const badge = <ToneBadge tone={status.tone} testId="mqtt-status-badge">{status.label}</ToneBadge>;
  return (
    <div data-testid="mqtt-status" data-status={status.status} data-job-state={job?.state ?? 'none'}>
      <IntegrationCard title="Subscription health" titleAside={badge} actions={<SubscriptionCommands job={job} state={actions} />} help={SUBSCRIPTION_HELP}>
        <SubscriptionMarks connection={connection} subscription={subscription} />
        <PersistFailure subscription={subscription} ago={ago} />
        <SubscriptionFacts subscription={subscription} lastMessage={lastMessageOf(connection, subscription)} ago={ago} />
        <TechnicalDetails connection={connection} subscription={subscription} ago={ago} timezone={timezone} />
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
      <p className="mt-1 break-words">{ago(failed.at)} — {failed.error}</p>
    </div>
  );
}

/** The six facts; the persist time restarts with the data intake (ruling 13), the last message is the list's. */
function SubscriptionFacts({ subscription, lastMessage, ago }: { subscription: MqttSubscription; lastMessage: string | null; ago: Ago }) {
  const { job, health } = subscription;
  return (
    <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3" aria-label="Operational subscription facts">
      <Fact label="Last observation">{ago(job?.lastObservationAt ?? null)}</Fact>
      <Fact label="Last message" testId="mqtt-last-message">{ago(lastMessage, 'none received')}</Fact>
      <Fact label="Last persist (since the data intake last restarted)">{ago(health.lastPersistAt, SINCE_RESTART_NONE)}</Fact>
      <Fact label="Heartbeat">{ago(job?.heartbeatAt ?? null)}</Fact>
      <Fact label="In flight">{health.inflight}</Fact>
      <Fact label="Reconnects" testId="mqtt-reconnects">{health.reconnects}</Fact>
    </dl>
  );
}

type MarksProps = Pick<SubscriptionStatusProps, 'connection' | 'subscription'>;

/** A pending restart: the settings were saved after the subscription started (ruling 13: "settings version"). */
function RestartPending({ connection, subscription }: MarksProps) {
  const { job, health } = subscription;
  if (job === null || health.configVersion === null || health.configVersion === connection.configVersion) return null;
  return <ToneBadge tone="busy">Restart pending (settings version {connection.configVersion}, running version {health.configVersion})</ToneBadge>;
}

/** Whether the source said it is available (its Last Will), when it said so. */
function SourceAvailability({ available }: { available: boolean | null }) {
  if (available === null) return null;
  return (
    <ToneBadge tone={available ? 'ok' : 'warning'} testId="mqtt-source-available">
      {available ? 'Source available' : 'Source unavailable (Last Will / OFFLINE)'}
    </ToneBadge>
  );
}

/** The job state (classification, neutral), the source availability and a pending restart, under the head. */
function SubscriptionMarks({ connection, subscription }: MarksProps) {
  const { job, health, status } = subscription;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
        {job && <StatusBadge tone="neutral" data-testid="mqtt-job-state" data-state={job.state}>Job {labelOf(JOB_STATE_LABELS, job.state).toLowerCase()}</StatusBadge>}
        <SourceAvailability available={health.sourceAvailable} />
        <RestartPending connection={connection} subscription={subscription} />
      </div>
      {status.detail && <p className="break-words text-xs text-danger">{status.detail}</p>}
    </div>
  );
}

function TechnicalDetails({ connection, subscription, ago, timezone }: MarksProps & { ago: Ago; timezone: string }) {
  const { job, health } = subscription;
  const { shortDateTime } = useShortForms(timezone);
  return (
    <details className="min-w-0 border-t pt-3 text-sm" data-testid="mqtt-technical-details">
      <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Technical connection details</summary>
      <dl className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">
        <Fact label="Effective client id" testId="mqtt-client-id"><span className="break-all font-mono">{health.effectiveClientId ?? connection.effectiveClientId ?? 'Not set'}</span></Fact>
        <Fact label="Session present on last connect">{yesNo(health.sessionPresent)}</Fact>
        <Fact label="Lease">{job?.leaseOwner ? `${job.leaseOwner} until ${job.leaseExpiry ? shortDateTime(job.leaseExpiry) : 'not set'}` : 'none'}</Fact>
        <Fact label="Subscribed filters"><span className="break-all font-mono">{health.subscribedTopics.length > 0 ? health.subscribedTopics.join(', ') : 'none yet'}</span></Fact>
        {health.lastAvailabilityAt && <Fact label="Last availability message">{ago(health.lastAvailabilityAt)}</Fact>}
      </dl>
    </details>
  );
}

function Fact({ label, testId, children }: { label: string; testId?: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words" data-testid={testId}>{children}</dd>
    </div>
  );
}
