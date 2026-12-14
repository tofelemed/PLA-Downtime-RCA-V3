import { Suspense } from 'react';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { DataState } from '@/features/ux-kit/data-state';
import { LazyMqttConnectionPanel } from '../mqtt/mqtt-lazy';
import { ConnectionFactsCard } from './connection-facts-card';

export interface ConnectionDetailProps {
  connection: ConnectionView;
  timezone: string;
}

/**
 * One connection's cards in a bento grid (owner 14 Dec 2026): its facts beside the subscription, the connection test
 * under them. Any other stored source is read-only: only its facts (a PI Web API row says the PI connector is gone, P8 8.1a).
 */
export function ConnectionDetail({ connection, timezone }: ConnectionDetailProps) {
  const ot = connection.sourceType === 'mqtt';
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2" data-testid="connection-detail" data-connection-id={connection.id} data-source-type={connection.sourceType}>
      <ConnectionFactsCard connection={connection} />
      {ot && (
        <Suspense fallback={<DataState state="loading" />}>
          <LazyMqttConnectionPanel connection={connection} timezone={timezone} />
        </Suspense>
      )}
    </div>
  );
}
