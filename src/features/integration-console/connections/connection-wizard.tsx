import { Suspense } from 'react';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { PI_RETIRED_TEXT } from '../model/source-types';
import { LazyMqttWizardBody } from '../mqtt/mqtt-lazy';

export interface ConnectionWizardProps {
  /** null = create a new connection */
  connection: ConnectionView | null;
  onClose: () => void;
  onSaved: (connection: ConnectionView) => void;
}

const UNSUPPORTED_TEXT = 'No adapter for this source type is installed yet; it cannot be changed from here.';

/**
 * Create or change a connection on its own page (plan 3.7): a new connection opens the MQTT gateway form directly,
 * since Traverse Forge reads the MQTT gateway only (P8 8.1a). A stored connection of another source (a PI Web API
 * row is history) is read-only. The form, and with it the typed password, lives in memory only.
 */
export function ConnectionWizard({ connection, onClose, onSaved }: ConnectionWizardProps) {
  if (connection === null || connection.sourceType === 'mqtt') {
    return (
      <div className="space-y-4" data-testid="connection-wizard">
        <Suspense fallback={<DataState state="loading" />}>
          <LazyMqttWizardBody connection={connection} onClose={onClose} onSaved={onSaved} />
        </Suspense>
      </div>
    );
  }
  return (
    <div className="space-y-4" data-testid="connection-wizard">
      <p className="text-sm text-muted-foreground" data-testid="connection-read-only">
        {connection.sourceType === 'pi_web_api' ? PI_RETIRED_TEXT : UNSUPPORTED_TEXT}
      </p>
      <div className="flex justify-end">
        <Button variant="outline" onClick={onClose}>
          Back
        </Button>
      </div>
    </div>
  );
}
