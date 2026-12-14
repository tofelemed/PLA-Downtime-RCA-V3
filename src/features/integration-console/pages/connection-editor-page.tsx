import { useNavigate, useParams } from 'react-router-dom';
import { useConnection } from '@/api/v2/queries/integration-connections';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ConnectionWizard } from '../connections/connection-wizard';
import { CONNECTION_WRITE_REFUSAL } from '../model/role-words';
import { connectionPath, consolePath } from '../paths';

/**
 * `/connectivity/connections/new` and `/connectivity/connections/:connectionId/edit` (owner 14 Dec 2026): "Connectivity ›
 * New connection" or "Connectivity › Edit <connection>", the parent clickable, then the step form (Cancel leaves it; the
 * typed password is discarded).
 */
export function ConnectionEditorPage() {
  const { connectionId } = useParams();
  const navigate = useNavigate();
  const tenantId = useV2TenantId();
  const { canWriteIntegration } = useCapabilities();
  const existing = useConnection(tenantId && connectionId ? connectionId : null);
  const cancelTo = connectionId ? connectionPath(connectionId) : consolePath();
  const title = connectionId ? `Edit ${existing.data?.displayName ?? 'connection'}` : 'New connection';
  const body = () => {
    if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to manage its connections." />;
    if (!canWriteIntegration) return <DataState state="no-permission" detail={CONNECTION_WRITE_REFUSAL} />;
    if (!connectionId) return <ConnectionWizard connection={null} onClose={() => navigate(cancelTo)} />;
    return (
      <DataState state={dataStateOf(existing)} error={existing.error} onRetry={() => void existing.refetch()}>
        {existing.data && <ConnectionWizard key={existing.data.id} connection={existing.data} onClose={() => navigate(cancelTo)} />}
      </DataState>
    );
  };
  return (
    <Page>
      <PageHeader parent={{ to: consolePath(), label: 'Connectivity' }} title={title} />
      {body()}
    </Page>
  );
}
