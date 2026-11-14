import { useCapabilities } from '@/features/auth/use-capabilities';
import { CsvImportForm } from '@/features/ux-kit/csv-import';
import { DataState } from '@/features/ux-kit/data-state';
import { MasterDataLayout } from '../components/master-data-layout';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { CSV_HEADER, DICTIONARY_PAGE } from './dictionary-import-model';
import { dictionaryImportHelp } from './dictionary-help';
import { useDictionaryImporter } from './use-dictionary-importer';

const COLUMNS = CSV_HEADER.split(',');

const COLUMN_HELP = (
  <p>
    kind (equipment_class, maintainable_item, failure_mode, failure_mechanism, failure_cause or detection_method), the equipment
    class code for items and modes (empty = every class), code, name, an optional description and category, asset types
    separated by ; (classes only) and isPending (true for a pending / unknown choice). Changed entries get a new version;
    entries missing from the file are kept.
  </p>
);

function DictionaryImportForm() {
  const importer = useDictionaryImporter();
  return (
    <CsvImportForm
      id="dictionary"
      columns={COLUMNS}
      columnHelp={COLUMN_HELP}
      templateName="failure-dictionary-template.csv"
      example="equipment_class,,PU,Pumps,,,Pump,"
      importer={importer}
      listPath={DICTIONARY_PAGE}
      help={dictionaryImportHelp()}
    />
  );
}

/**
 * `/master-data/failure-dictionary/import`: the maintenance code export as CSV, on the shared import form (page 50
 * ruling 32): the eyebrow and the title, no back link (the tab row and Cancel lead back); master-data writers import
 * (manager approvers included, Ask 50.1), reliability engineers get the refusal.
 */
export function DictionaryImportPage() {
  const canWrite = useMasterDataWriter();
  const { canValidateFailures, canWriteCodes } = useCapabilities();
  return (
    <MasterDataLayout title="Import failure dictionary" eyebrow="Configuration" alsoAllowed={canValidateFailures || canWriteCodes}>
      {canWrite ? (
        <DictionaryImportForm />
      ) : (
        <DataState state="no-permission" detail="Master-data administrators and manager approvers import the failure dictionary." />
      )}
    </MasterDataLayout>
  );
}
