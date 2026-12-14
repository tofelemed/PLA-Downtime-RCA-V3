import { Link } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { ActionIcon } from '@/lib/icons';
import { MasterDataGate } from '../../components/master-data-gate';
import { useReliabilityFormat } from '../shared/use-reliability-format';
import { WorkOrderFilters } from './work-order-filters';
import { operationsHelp } from './work-order-help';
import { RELIABILITY, WORK_ORDERS_NAME, WORK_ORDERS_PATH } from './work-order-names';
import { WorkOrderTable } from './work-order-table';
import { useOperationFilters } from './use-operation-filters';

const OPERATIONS = 'Operations';

/** "Import" (grey) at the right end of the card head, for work-order writers: the import's own sub page. */
function ImportLink() {
  return (
    <Button asChild variant="secondary" data-testid="work-orders-import-open">
      <Link to={`${WORK_ORDERS_PATH}/import`}>
        <ActionIcon.import aria-hidden="true" />
        Import
      </Link>
    </Button>
  );
}

/**
 * `/master-data/work-orders` (SME D10, page 26; owner 15 Dec 2026): CMMS work-order operations — the actual diagnosis,
 * repair and test times minus waiting that give "Mean active repair time"; work-order creation and closure never count.
 * Eyebrow "Reliability" and the menu name; one card whose head holds the asset filter, the one "?" and, for work-order
 * writers, Import (the CMMS export on its own step page). Who may open the page is unchanged.
 */
export function WorkOrdersPage() {
  const { canWriteWorkOrders } = useCapabilities();
  const format = useReliabilityFormat();
  const filters = useOperationFilters();
  return (
    <MasterDataGate title={WORK_ORDERS_NAME} alsoAllowed={canWriteWorkOrders} eyebrow={RELIABILITY}>
      <Page width="wide">
        <PageHeader eyebrow={RELIABILITY} title={WORK_ORDERS_NAME} breadcrumbs={false} actions={<ReadOnlyHint />} />
        <Section
          framed
          title={OPERATIONS}
          filters={<WorkOrderFilters assetId={filters.assetId} eventId={filters.eventId} onChange={filters.set} />}
          help={operationsHelp()}
          actions={canWriteWorkOrders ? <ImportLink /> : undefined}
          attributes={{ 'data-testid': 'work-orders-operations' }}
        >
          <WorkOrderTable filters={{ assetId: filters.assetId || undefined, eventId: filters.eventId || undefined }} format={format} density="compact" writer={canWriteWorkOrders} />
        </Section>
      </Page>
    </MasterDataGate>
  );
}
