import { useParams } from 'react-router-dom';
import { useConnection } from '@/api/v2/queries/integration-connections';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useDocumentTitle } from '@/features/ux-kit/page-layout/use-document-title';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { ConnectionStateBadge } from '../connections/connection-cells';
import { ConnectionDetail } from '../connections/connection-detail';
import { ConnectionHeaderActions } from '../connections/connection-header-actions';
import { useBackTarget } from '../hooks/use-back-target';
import { consolePath } from '../paths';

/**
 * `/connectivity/connections/:connectionId` (owner 14 Dec 2026): "Connectivity › <connection>" with the parent link to
 * the list as left, its state beside the title and its actions top right, then its cards in a bento grid (no tabs since
 * 12 Dec 2026; an old `?tab=` is ignored). The browser tab reads "<connection> · Connection".
 */
export function ConnectionPage() {
  const { connectionId = '' } = useParams();
  const tenantId = useV2TenantId();
  const { timezone } = usePlantTimezone();
  const back = useBackTarget(consolePath());
  const query = useConnection(tenantId ? connectionId : null);
  const connection = query.data;
  useDocumentTitle(connection ? `${connection.displayName} · Connection` : 'Connectivity · Connection');
  return (
    <Page width="wide">
      <PageHeader
        parent={{ to: back, label: 'Connectivity' }}
        title={connection?.displayName ?? 'Connection'}
        titleAside={connection ? <ConnectionStateBadge active={connection.isActive} testId="connection-active" /> : undefined}
        actions={connection ? <ConnectionHeaderActions connection={connection} /> : undefined}
        documentTitle={false}
      />
      {!tenantId ? (
        <DataState state="no-permission" detail="Choose a plant to manage its connections." />
      ) : (
        <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
          {connection && <ConnectionDetail key={connection.id} connection={connection} timezone={timezone} />}
        </DataState>
      )}
    </Page>
  );
}
