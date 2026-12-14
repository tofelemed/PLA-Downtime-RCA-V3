import { useNavigate } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CsvImportSteps } from '@/features/ux-kit/csv-import';
import { DataState } from '@/features/ux-kit/data-state';
import { ProductionRulesSubPage } from '../shared/production-rules-layout';
import { STANDBY_CSV_COLUMNS, STANDBY_CSV_HEADER, STANDBY_CSV_SAMPLE, STANDBY_PATH } from './standby-import-model';
import { useStandbyImporter } from './use-standby-importer';

const COLUMNS = STANDBY_CSV_HEADER.split(',');

/** The columns in plain words, behind the expected columns' "?" (the file format is a hard rule). */
const COLUMN_HELP = `${STANDBY_CSV_COLUMNS}. The asset may be named by assetId instead of assetCode. A row whose external reference is already stored replaces that entry. A JSON list of rows with the same names also works in the paste box.`;

function StandbyImportSteps() {
  const importer = useStandbyImporter();
  const navigate = useNavigate();
  return (
    <CsvImportSteps
      id="standby-log"
      columns={COLUMNS}
      columnHelp={COLUMN_HELP}
      templateName="standby-log-template.csv"
      example={STANDBY_CSV_SAMPLE}
      importer={importer}
      listPath={STANDBY_PATH}
      listLabel="Standby equipment"
      onCancel={() => navigate(STANDBY_PATH)}
    />
  );
}

/**
 * `/master-data/standby-equipment/import` (owner 14 Dec 2026): "Production rules › Import standby log", the demand / test /
 * running log of standby equipment as CSV in steps (file → check → confirm → result); standby writers import, every other
 * reader gets the refusal.
 */
export function StandbyImportPage() {
  const { canWriteStandby } = useCapabilities();
  return (
    <ProductionRulesSubPage parentTo={STANDBY_PATH} title="Import standby log" alsoAllowed={canWriteStandby}>
      {canWriteStandby ? <StandbyImportSteps /> : <DataState state="no-permission" detail="Your role does not record the standby log." />}
    </ProductionRulesSubPage>
  );
}
