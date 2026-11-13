import { useSearchParams } from 'react-router-dom';
import { useImportWorkOrderOperations } from '@/api/v2/queries/reliability-work-orders';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { MasterDataLayout } from '../../components/master-data-layout';
import { RowsImportPanel } from '../shared/rows-import-panel';
import { useReliabilityFormat } from '../shared/use-reliability-format';
import { WORK_ORDER_CSV_EXAMPLE, WORK_ORDER_CSV_COLUMNS, workOrderImportSummary, workOrderRowOf } from './work-order-import-model';
import { WorkOrderBand } from './work-order-band';
import { importHelp, operationsHelp } from './work-order-help';
import { WorkOrderTable } from './work-order-table';

/** Filters in the URL (`?assetId=`, `?eventId=` from a stop's page), so Back and links keep them. */
function useOperationFilters() {
  const [params, setParams] = useSearchParams();
  const assetId = params.get('assetId') ?? '';
  const eventId = params.get('eventId') ?? '';
  const set = (key: 'assetId' | 'eventId', value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  return { assetId, eventId, set };
}

/**
 * `/master-data/work-orders` (SME D10, page 26): CMMS work-order operations — the actual diagnosis, repair and test
 * times minus waiting that give "Mean active repair time"; work-order creation and closure never count. The band
 * scopes the list; both cards are report cards with one help each; the import is for work-order writers only.
 */
export function WorkOrdersPage() {
  const { canWriteWorkOrders } = useCapabilities();
  const format = useReliabilityFormat();
  const filters = useOperationFilters();
  const importer = useImportWorkOrderOperations();
  return (
    <MasterDataLayout title="Work-order operations" eyebrow="Asset reliability" alsoAllowed={canWriteWorkOrders}>
      <WorkOrderBand assetId={filters.assetId} eventId={filters.eventId} onChange={filters.set} />
      <Section framed title="Operations" help={operationsHelp()}>
        <WorkOrderTable filters={{ assetId: filters.assetId || undefined, eventId: filters.eventId || undefined }} format={format} density="compact" writer={canWriteWorkOrders} />
      </Section>
      {canWriteWorkOrders && (
        <Section framed title="Import the CMMS export" help={importHelp()}>
          <RowsImportPanel
            id="work-orders"
            columns={WORK_ORDER_CSV_COLUMNS}
            example={WORK_ORDER_CSV_EXAMPLE}
            mapRow={workOrderRowOf}
            submit={importer.submit}
            summary={workOrderImportSummary}
            pending={importer.isPending}
          />
        </Section>
      )}
    </MasterDataLayout>
  );
}
