import { Suspense } from 'react';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { DataState } from '@/features/ux-kit/data-state';
import { PI_RETIRED_TEXT } from '../model/source-types';
import { LazyMqttConnectionPanel } from '../mqtt/mqtt-lazy';

export interface ConnectionDetailProps {
  connection: ConnectionView;
  timezone: string;
}

const UNSUPPORTED_TEXT = 'No adapter for this source type is installed yet; it cannot be tested or run from here.';

/**
 * One connection under its band: an MQTT connection gets the subscription panel and its tabs (page 56 ruling 7). Any
 * other stored source is read-only; a PI Web API row says the PI connector is gone (P8 8.1a).
 */
export function ConnectionDetail({ connection, timezone }: ConnectionDetailProps) {
  if (connection.sourceType === 'mqtt') {
    return (
      <div data-testid="connection-detail" data-connection-id={connection.id} data-source-type="mqtt">
        <Suspense fallback={<DataState state="loading" />}>
          <LazyMqttConnectionPanel connection={connection} timezone={timezone} />
        </Suspense>
      </div>
    );
  }
  return (
    <p className="text-sm text-muted-foreground" data-testid="connection-detail" data-connection-id={connection.id} data-source-type={connection.sourceType}>
      {connection.sourceType === 'pi_web_api' ? PI_RETIRED_TEXT : UNSUPPORTED_TEXT}
    </p>
  );
}
