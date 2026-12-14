import { useNavigate } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CsvImportSteps } from '@/features/ux-kit/csv-import';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { MasterDataGate } from '../../components/master-data-gate';
import { WORK_ORDER_CSV_COLUMNS, WORK_ORDER_CSV_HEADER, WORK_ORDER_CSV_SAMPLE } from './work-order-import-model';
import { RELIABILITY, WORK_ORDERS_NAME, WORK_ORDERS_PATH } from './work-order-names';
import { useWorkOrderImporter } from './use-work-order-importer';

const TITLE = 'Import operations';
const COLUMNS = WORK_ORDER_CSV_HEADER.split(',');

/** The columns in plain words and the import's hard rules, behind the expected columns' "?". */
const COLUMN_HELP = `${WORK_ORDER_CSV_COLUMNS}. The asset may be named by assetId instead of assetCode. A row replaces the stored operation with the same work-order and operation numbers, or adds it; a row without a stop is linked to the stop of its asset running at the operation start. Start, end and waiting are the operation’s actual times, never the work order’s creation or closure. A JSON list of rows with the same names also works in the paste box.`;

/** The confirm step's own row: what the import changes besides the operations. */
const CONFIRM_FACTS = [{ label: 'After the import', value: 'The periods of the linked stops are recalculated.' }] as const;

function WorkOrderImportSteps() {
  const importer = useWorkOrderImporter();
  const navigate = useNavigate();
  return (
    <CsvImportSteps
      id="work-orders"
      columns={COLUMNS}
      columnHelp={COLUMN_HELP}
      templateName="work-order-operations-template.csv"
      example={WORK_ORDER_CSV_SAMPLE}
      importer={importer}
      listPath={WORK_ORDERS_PATH}
      listLabel={WORK_ORDERS_NAME}
      onCancel={() => navigate(WORK_ORDERS_PATH)}
      confirmFacts={CONFIRM_FACTS}
    />
  );
}

/**
 * `/master-data/work-orders/import` (owner 15 Dec 2026): "Work-order operations › Import operations", the CMMS export
 * as CSV in steps (file → check → confirm → result), same import call as before; work-order writers import, every other
 * reader of the list gets the refusal.
 */
export function WorkOrderImportPage() {
  const { canWriteWorkOrders } = useCapabilities();
  return (
    <MasterDataGate title={TITLE} alsoAllowed={canWriteWorkOrders} eyebrow={RELIABILITY}>
      <Page>
        <PageHeader parent={{ to: WORK_ORDERS_PATH, label: WORK_ORDERS_NAME }} title={TITLE} actions={<ReadOnlyHint />} />
        {canWriteWorkOrders ? <WorkOrderImportSteps /> : <DataState state="no-permission" detail="Your role does not import work-order operations." />}
      </Page>
    </MasterDataGate>
  );
}
