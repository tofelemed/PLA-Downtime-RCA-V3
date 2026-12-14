import { Link } from 'react-router-dom';
import { useUpdateConnection } from '@/api/v2/queries/integration-connections';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { Button } from '@/features/ux-kit/controls/button';
import { ConsoleRefusal } from '../components/console-refusal';
import { isSourceSupported } from '../model/source-types';
import { editConnectionPath } from '../paths';
import { ProductionLossEventsExit } from './production-loss-events-exit';

/** Deactivate (asks first) or Activate, grey; a refused command shows under the header. */
function ActiveToggle({ connection, update }: { connection: ConnectionView; update: ReturnType<typeof useUpdateConnection> }) {
  const toggle = () => update.submit({ connection, body: { isActive: !connection.isActive } });
  if (!connection.isActive) {
    return (
      <Button variant="secondary" onClick={() => void toggle().catch(() => null)} disabled={update.isPending} data-testid="connection-toggle">
        Activate
      </Button>
    );
  }
  return (
    <ConfirmDialog
      trigger={
        <Button variant="secondary" disabled={update.isPending} data-testid="connection-toggle">
          Deactivate
        </Button>
      }
      title={`Deactivate ${connection.displayName}?`}
      description="Its jobs stop reading from the source until the connection is activated again."
      confirmLabel="Deactivate"
      destructive
      onConfirm={toggle}
    />
  );
}

/**
 * The connection page's actions, top right (owner 14 Dec 2026): "Production loss events" (grey, once the connection has a
 * PLA message or PLA units), Deactivate / Activate (grey) and Edit (primary) for writers of an OT connection. A stored
 * PI Web API row offers no command (P8 8.1a).
 */
export function ConnectionHeaderActions({ connection }: { connection: ConnectionView }) {
  const { canWriteIntegration } = useCapabilities();
  const update = useUpdateConnection();
  const writable = isSourceSupported(connection.sourceType) && canWriteIntegration;
  return (
    <>
      <ProductionLossEventsExit connection={connection} />
      {writable && <ActiveToggle connection={connection} update={update} />}
      {writable && (
        <Button asChild>
          <Link to={editConnectionPath(connection.id)} data-testid="connection-edit">
            Edit
          </Link>
        </Button>
      )}
      {Boolean(update.error) && (
        <div className="basis-full">
          <ConsoleRefusal error={update.error} />
        </div>
      )}
    </>
  );
}
