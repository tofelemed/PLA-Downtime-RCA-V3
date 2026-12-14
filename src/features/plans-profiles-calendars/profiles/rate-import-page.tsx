import { useNavigate } from 'react-router-dom';
import { Input } from '@/features/ux-kit/controls/input';
import { CsvImportSteps } from '@/features/ux-kit/csv-import';
import type { FormStep } from '@/features/ux-kit/step-form';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { FormField } from '../components/form-field';
import { NativeSelect } from '../components/native-select';
import { ShiftsRatesSubLayout } from '../components/shifts-rates-layout';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { useProfilesBack } from '../hooks/use-profiles-back';
import { LIST_LABEL, useRateImporter, type ImportKind } from '../hooks/use-rate-import-form';
import { RATE_FILE_COLUMN_HELP } from '../model/profiles-help';
import { IMPORT_KIND_OPTIONS, RATE_FILE_COLUMNS, RATE_KIND_NAMES } from '../model/rate-import';
import { RateImportStatus } from './rate-import-status';

/** The approval wait, a row of the confirm step (owner D24, Ask 53.2): a material fact, never only in a help. */
const APPROVAL_FACT = 'Another manager approver approves before the rates are stored';

type Importer = ReturnType<typeof useRateImporter>;

/** Step "Document": the kind of rates and the document reference (a reference already imported is a new revision). */
function documentStep(rates: Importer): FormStep {
  return {
    key: 'document',
    label: 'Document',
    blockedReason: rates.leadBlocked,
    content: (
      <div className="flex flex-wrap items-start gap-3" data-testid="rate-import-dialog">
        <FormField id="importKind" label="Kind" className="w-56">
          <NativeSelect size="form" id="importKind" value={rates.kind} options={IMPORT_KIND_OPTIONS} onChange={(v) => rates.setKind(v as ImportKind)} />
        </FormField>
        <FormField id="externalId" label="Document reference" required className="w-60">
          <Input id="externalId" title="A reference already imported replaces that document’s earlier revision on approval." value={rates.externalId} onChange={(e) => rates.setExternalId(e.target.value)} />
        </FormField>
      </div>
    ),
  };
}

/**
 * `/planning/profiles/import` (owner 14 Dec 2026): "Shifts & rates › Import rates", budget / forecast / MPC rates from
 * a CSV file on the shared step-wise import (Document → File → Check → Confirm → result). The server's job checks
 * every line and then waits for another manager approver; the Import status card follows the file just sent, or the
 * import Pending approvals links to (`?importId=`), where the second person approves or returns it.
 */
export function RateImportPage() {
  const refs = usePlanningRefs();
  const navigate = useNavigate();
  const [params] = useLatestSearchParams();
  const back = useProfilesBack();
  const rates = useRateImporter(back.to);
  const shownImport = rates.importId ?? params.get('importId');
  const confirmFacts = [
    { label: 'Kind', value: RATE_KIND_NAMES[rates.kind] },
    { label: 'Document', value: rates.externalId.trim() },
    { label: 'Approval', value: APPROVAL_FACT },
  ];
  return (
    <ShiftsRatesSubLayout parentTo={back.to} title="Import rates">
      <div className="space-y-4">
        <CsvImportSteps
          id="rate"
          columns={RATE_FILE_COLUMNS}
          columnHelp={RATE_FILE_COLUMN_HELP}
          templateName="rate-import-template.csv"
          importer={rates.importer}
          listPath={back.to}
          listLabel={LIST_LABEL}
          onCancel={() => void rates.confirmLeave().then((leave) => leave && navigate(back.to))}
          leadStep={documentStep(rates)}
          confirmFacts={confirmFacts}
          pasteLabel="Or paste the lines"
        />
        {shownImport && <RateImportStatus importId={shownImport} timezone={refs.timezone} />}
      </div>
    </ShiftsRatesSubLayout>
  );
}
