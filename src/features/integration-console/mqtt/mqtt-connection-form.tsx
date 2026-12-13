import { useState } from 'react';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { ConsoleRefusal } from '../components/console-refusal';
import { AdvancedFields } from './form/advanced-fields';
import { MainFields } from './form/main-fields';
import { useConnectionForm } from './hooks/use-connection-form';
import { isGatewayConnection } from './model/gateway-form';
import { PARKED_LABELS } from './model/mqtt-health';
import { hasAdvancedErrors } from './model/server-field-errors';

export interface MqttConnectionFormProps {
  /** null = create */
  connection: ConnectionView | null;
  onClose: () => void;
  onSaved: (connection: ConnectionView) => void;
}

/** A connection stored with a profile kind removed in P8 8.1c (parked): saving the form replaces its profile. */
function RemovedProfileNotice({ connection }: { connection: ConnectionView | null }) {
  if (!connection || isGatewayConnection(connection)) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" data-testid="mqtt-removed-profile">
      <StatusBadge tone="warning">{PARKED_LABELS.profile_kind_removed}</StatusBadge>
      <span className="text-muted-foreground">Save the connection with a topic prefix: it reads no data until then.</span>
    </div>
  );
}

/**
 * The MQTT connection form on one page (owner decision 12 Dec 2026): name, broker URL, user, password and topic
 * prefix, then Advanced (closed; TLS, client id, session timings). Client-side rules mirror the server's; a 422 lands
 * on its field, and Advanced opens when the field is inside it. Leaving with unsaved changes asks first.
 */
export function MqttConnectionForm({ connection, onClose, onSaved }: MqttConnectionFormProps) {
  const state = useConnectionForm(connection, onSaved);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const fieldProps = { form: state.form, errors: state.errors, onChange: state.change };
  const { confirmLeave } = useUnsavedChangesGuard(state.dirty);
  const cancel = async () => {
    if (await confirmLeave()) onClose();
  };
  return (
    <div className="space-y-4" data-testid="mqtt-connection-form">
      <RemovedProfileNotice connection={connection} />
      <MainFields {...fieldProps} hasSecret={connection?.hasSecret ?? false} />
      <AdvancedFields {...fieldProps} open={advancedOpen || hasAdvancedErrors(state.errors)} onToggle={setAdvancedOpen} />
      <ConsoleRefusal error={state.failed} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={() => void cancel()}>
          Cancel
        </Button>
        <Button onClick={() => void state.save()} disabled={state.isPending} data-testid="connection-save">
          {connection ? 'Save changes' : 'Create connection'}
        </Button>
      </div>
    </div>
  );
}
