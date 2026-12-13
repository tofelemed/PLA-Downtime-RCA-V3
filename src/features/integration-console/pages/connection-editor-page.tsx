import { useNavigate, useParams } from 'react-router-dom';
import { useConnection } from '@/api/v2/queries/integration-connections';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ObjectReadBand } from '../components/object-read-band';
import { ConnectionWizard } from '../connections/connection-wizard';
import { CONNECTION_WRITE_REFUSAL } from '../model/role-words';
import { sourceTypeLabel } from '../model/source-types';
import { connectionPath, consolePath } from '../paths';

/**
 * `/connectivity/connections/new` and `/connectivity/connections/:connectionId/edit` (page 56 rulings 1, 19, 20): the
 * eyebrow and title, on edit a read-only band with the connection and "Connection ↗", then the form or wizard (Back
 * leaves it; the typed password is discarded).
 */
export function ConnectionEditorPage() {
  const { connectionId } = useParams();
  const navigate = useNavigate();
  const tenantId = useV2TenantId();
  const { canWriteIntegration } = useCapabilities();
  const existing = useConnection(tenantId && connectionId ? connectionId : null);
  const cancelTo = connectionId ? connectionPath(connectionId) : consolePath();
  const saved = (connection: ConnectionView) => navigate(connectionPath(connection.id), { replace: true });
  const body = () => {
    if (!tenantId) return <DataState state="no-permission" detail="Choose a plant (tenant) to manage its integrations." />;
    if (!canWriteIntegration) return <DataState state="no-permission" detail={CONNECTION_WRITE_REFUSAL} />;
    if (!connectionId) return <ConnectionWizard connection={null} onClose={() => navigate(cancelTo)} onSaved={saved} />;
    return (
      <DataState state={dataStateOf(existing)} error={existing.error} onRetry={() => void existing.refetch()}>
        {existing.data && <ConnectionWizard key={existing.data.id} connection={existing.data} onClose={() => navigate(cancelTo)} onSaved={saved} />}
      </DataState>
    );
  };
  return (
    <Page>
      <PageHeader eyebrow="Administration" title={connectionId ? 'Edit connection' : 'New connection'} breadcrumbs={false} />
      <div className="space-y-4">
        {connectionId && existing.data && (
          <ObjectReadBand label="Connection" object={existing.data.displayName} facts={sourceTypeLabel(existing.data.sourceType)} exit={{ to: cancelTo, label: 'Connection' }} testId="connection-edit-band" />
        )}
        {body()}
      </div>
    </Page>
  );
}
