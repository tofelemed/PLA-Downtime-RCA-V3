import { useParams } from 'react-router-dom';
import { useConnection } from '@/api/v2/queries/integration-connections';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useDocumentTitle } from '@/features/ux-kit/page-layout/use-document-title';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { ConnectionBand } from '../connections/connection-band';
import { ConnectionDetail } from '../connections/connection-detail';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * `/connectivity/connections/:connectionId` (page 56 rulings 1, 5): the eyebrow and "Connection", the object band (also
 * while the connection loads or failed), then its tabs (`?tab=`). The browser tab reads "<connection> · Connection".
 */
export function ConnectionPage() {
  const { connectionId = '' } = useParams();
  const [params] = useLatestSearchParams();
  const tenantId = useV2TenantId();
  const { timezone } = usePlantTimezone();
  const query = useConnection(tenantId ? connectionId : null);
  const connection = query.data;
  useDocumentTitle(connection ? `${connection.displayName} · Connection` : 'Integration · Connection');
  return (
    <Page width="wide">
      <PageHeader eyebrow="Integration" title="Connection" breadcrumbs={false} documentTitle={false} />
      {!tenantId ? (
        <DataState state="no-permission" detail="Choose a plant (tenant) to manage its integrations." />
      ) : (
        <div className="space-y-4">
          <ConnectionBand connectionId={connectionId} connection={connection} tab={params.get('tab')} />
          <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
            {connection && <ConnectionDetail key={connection.id} connection={connection} timezone={timezone} />}
          </DataState>
        </div>
      )}
    </Page>
  );
}
