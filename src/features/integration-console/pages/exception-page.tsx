import { useParams } from 'react-router-dom';
import { useIngestionException } from '@/api/v2/queries/ingestion-exceptions';
import { useConnection } from '@/api/v2/queries/integration-connections';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { IngestionExceptionDetailView } from '@/api/v2/types/integrations';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useDocumentTitle } from '@/features/ux-kit/page-layout/use-document-title';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { useBackTarget } from '../hooks/use-back-target';
import { problemLabelOf } from '../model/exception-flow';
import { consolePath } from '../paths';
import { ExceptionDetail } from '../quarantine/exception-detail';
import { ExceptionStateBadge } from '../quarantine/quarantine-cells';

/** "Connectivity › <problem>", the parent link to the list as left, the state beside the title. */
function ExceptionHeader({ exception, back }: { exception: IngestionExceptionDetailView | undefined; back: string }) {
  return (
    <PageHeader
      parent={{ to: back, label: 'Connectivity' }}
      title={exception ? problemLabelOf(exception) : 'Rejected message'}
      titleAside={exception ? <ExceptionStateBadge state={exception.state} testId="exception-state" /> : undefined}
      documentTitle={false}
    />
  );
}

/**
 * `/connectivity/quarantine/:exceptionId` (owner 14 Dec 2026): "Connectivity › <problem>" with the parent link to the
 * Rejected messages list as left and the state beside the title, then What happened · Resolve · Technical detail.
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
  useDocumentTitle(exception ? `${problemLabelOf(exception)} · Rejected message` : 'Connectivity · Rejected message');
  return (
    <Page>
      <ExceptionHeader exception={exception} back={back} />
      {!tenantId ? (
        <DataState state="no-permission" detail="Choose a plant to see its rejected messages." />
      ) : (
        <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
          {exception && <ExceptionDetail exception={exception} connectionName={connectionName} timezone={timezone} />}
        </DataState>
      )}
    </Page>
  );
}
