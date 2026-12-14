import type { ConnectionView } from '@/api/v2/types/integrations';
import type { MqttSubscription } from '../hooks/use-mqtt-subscription';

export interface SubscriptionNotices {
  lines: string[];
  /** the subscription failed or cannot persist: the "!" in the danger tone */
  danger: boolean;
}

/** The settings were saved after the subscription started, so they do not apply yet. */
function restartPending({ connection, subscription }: { connection: ConnectionView; subscription: MqttSubscription }): boolean {
  const { job, health } = subscription;
  return job !== null && health.configVersion !== null && health.configVersion !== connection.configVersion;
}

/**
 * The Subscription card's notices, one line each in its one "!" (owner 13 Dec 2026): the status detail (why it failed,
 * is parked or disconnected), a persist failure the status does not already name, a pending restart and the job's error.
 */
export function subscriptionNotices(connection: ConnectionView, subscription: MqttSubscription): SubscriptionNotices {
  const { status, health, job } = subscription;
  const lines: string[] = [];
  if (status.detail) lines.push(status.status === 'persist_failed' ? `Persist failed: ${status.detail}` : status.detail);
  if (health.persistFailed && status.status !== 'persist_failed') lines.push(`Persist failed: ${health.persistFailed.error}`);
  if (restartPending({ connection, subscription })) lines.push('Restart pending: the saved settings apply after the subscription restarts.');
  if (job?.lastError && job.lastError !== status.detail) lines.push(`The subscription reported an error: ${job.lastError}`);
  return { lines, danger: status.tone === 'error' || health.persistFailed !== null };
}
