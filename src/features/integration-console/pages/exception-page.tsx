import { useParams } from 'react-router-dom';
import { useIngestionException } from '@/api/v2/queries/ingestion-exceptions';
import { useConnection } from '@/api/v2/queries/integration-connections';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useDocumentTitle } from '@/features/ux-kit/page-layout/use-document-title';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { useBackTarget } from '../hooks/use-back-target';
import { consolePath } from '../paths';
import { ExceptionBand } from '../quarantine/exception-band';
import { ExceptionDetail } from '../quarantine/exception-detail';
import { problemLabelOf } from '../model/exception-flow';

/**
 * `/connectivity/quarantine/:exceptionId` (page 56 rulings 1, 17): the eyebrow and "Rejected message", the item's band,
 * then What happened · Resolve · Technical detail.
 */
export function ExceptionPage() {
  const { exceptionId = '' } = useParams();
  const tenantId = useV2TenantId();
  const { timezone } = usePlantTimezone();
  const back = useBackTarget(consolePath('rejected'));
  const query = useIngestionException(exceptionId);
  const connection = useConnection(query.data?.connectionId ?? null);
  const exception = query.data;
  const connectionName = connection.data?.displayName ?? 'Unknown connection';
  useDocumentTitle(exception ? `${problemLabelOf(exception)} · Rejected message` : 'Integration · Rejected message');
  return (
    <Page>
      <PageHeader eyebrow="Administration" title="Rejected message" breadcrumbs={false} documentTitle={false} />
      {!tenantId ? (
        <DataState state="no-permission" detail="Choose a plant to see its rejected messages." />
      ) : (
        <div className="space-y-4">
          <ExceptionBand exception={exception} connectionName={connectionName} back={back} />
          <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
            {exception && <ExceptionDetail exception={exception} connectionName={connectionName} timezone={timezone} />}
          </DataState>
        </div>
      )}
    </Page>
  );
}
