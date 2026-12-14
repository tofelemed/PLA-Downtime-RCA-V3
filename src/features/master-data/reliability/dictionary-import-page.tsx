import { useNavigate } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CodesSubLayout } from '@/features/codes-admin/components/codes-layout';
import { CsvImportSteps } from '@/features/ux-kit/csv-import';
import { DataState } from '@/features/ux-kit/data-state';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { CSV_HEADER, DICTIONARY_PAGE } from './dictionary-import-model';
import { useDictionaryImporter } from './use-dictionary-importer';

const COLUMNS = CSV_HEADER.split(',');

/** The columns in plain words, behind the expected columns' "?" (the file format is a hard rule). */
const COLUMN_HELP =
  'kind (equipment_class, maintainable_item, failure_mode, failure_mechanism, failure_cause or detection_method), the equipment class code for items and modes (empty = every class), code, name, an optional description and category, asset types separated by ; (classes only) and isPending (true for a pending / unknown choice). Changed entries get a new version; entries missing from the file are kept.';

function DictionaryImportSteps() {
  const importer = useDictionaryImporter();
  const navigate = useNavigate();
  return (
    <CsvImportSteps
      id="dictionary"
      columns={COLUMNS}
      columnHelp={COLUMN_HELP}
      templateName="failure-dictionary-template.csv"
      example="equipment_class,,PU,Pumps,,,Pump,"
      importer={importer}
      listPath={DICTIONARY_PAGE}
      listLabel="Failure dictionary"
      onCancel={() => navigate(DICTIONARY_PAGE)}
    />
  );
}

/**
 * `/master-data/failure-dictionary/import` (owner 14 Dec 2026): "Codes & failures › Import failure dictionary", the
 * maintenance code export as CSV in steps (file → check → confirm → result); master-data writers import (manager
 * approvers included, Ask 50.1), reliability engineers get the refusal.
 */
export function DictionaryImportPage() {
  const canWrite = useMasterDataWriter();
  const { canValidateFailures, canWriteCodes } = useCapabilities();
  return (
    <CodesSubLayout parentTo={DICTIONARY_PAGE} title="Import failure dictionary" alsoAllowed={canValidateFailures || canWriteCodes}>
      {canWrite ? (
        <DictionaryImportSteps />
      ) : (
        <DataState state="no-permission" detail="Master-data administrators and manager approvers import the failure dictionary." />
      )}
    </CodesSubLayout>
  );
}
