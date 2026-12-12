import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Textarea } from '@/components/ui/textarea';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { FormField } from '../components/form-field';
import { NativeSelect } from '../components/native-select';
import { ProfilesAreaTabs } from '../components/profiles-area-tabs';
import { SaveRefusalAlert } from '../components/save-refusal-alert';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { useProfilesBack } from '../hooks/use-profiles-back';
import { useRateImportForm, type ImportKind } from '../hooks/use-rate-import-form';
import { refusalOf } from '../model/refusal';
import { rateFileHelp } from '../model/profiles-help';
import { RATE_FILE_PLACEHOLDER } from '../model/rate-import';
import { StatusIcon } from '@/lib/icons';
import { RateFileColumns } from './rate-file-columns';
import { RateImportStatus } from './rate-import-status';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

const KINDS = [
  { value: 'budget', label: 'Budget (monthly)' },
  { value: 'forecast', label: 'Forecast (daily)' },
  { value: 'mpc', label: 'MPC (becomes sustained)' },
];
/** Owner D24, page 53 Ask 53.2: the note above Import says what happens to the rates. */
const IMPORT_NOTE = 'The imported rates wait for another manager approver: they are stored, and replace the earlier revision of the same document, only once approved.';

/** The visible note above Import (page 53 ruling 18): a material fact, never only in the help. */
function ImportNote() {
  return (
    <p role="note" className="flex items-start gap-2 rounded-md border-l-[3px] border-status-info-fg bg-status-info-bg px-3 py-2 text-sm text-status-info-fg" data-testid="import-note">
      <StatusIcon.info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{IMPORT_NOTE}</span>
    </p>
  );
}

/**
 * `/planning/profiles/import`: budget / forecast / MPC rates from a CSV file. The file is sent as text;
 * the server parses and validates it in a background job and reports every refused line. When the job has
 * stored the rates the result dialog shows its counts and the form is cleared.
 */
export function RateImportPage() {
  const refs = usePlanningRefs();
  const [params] = useLatestSearchParams();
  const back = useProfilesBack();
  // the result dialog's "Back to Profiles & rates" returns to the list as the user left it
  const form = useRateImportForm(back.to);
  // the file just sent, or the import Pending approvals links to (`?importId=`)
  const shownImport = form.importId ?? params.get('importId');
  const reasonId = useId();
  const { fields, blocked } = form;
  const fieldError = (key: string) => refusalOf(form.failure)?.fieldErrors[key];
  return (
    <Page>
      <PageHeader eyebrow="Configuration" title="Import rates" breadcrumbs={false} />
      <ProfilesAreaTabs current="profiles" unitId={back.unitId} />
      <Section framed title="Rate file" help={rateFileHelp(<RateFileColumns />)}>
        <div className="space-y-3" data-testid="rate-import-dialog">
          <SaveRefusalAlert error={form.failure} timezone={refs.timezone} />
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="importKind" label="Kind">
              <NativeSelect size="form" id="importKind" value={fields.kind} options={KINDS} onChange={(v) => form.set({ kind: v as ImportKind })} />
            </FormField>
            <FormField id="externalId" label="Document reference" required hint="A reference already imported replaces that document’s earlier revision." error={fieldError('externalId')}>
              <Input id="externalId" value={fields.externalId} onChange={(e) => form.set({ externalId: e.target.value })} />
            </FormField>
          </div>
          <FormField id="csvFile" label="CSV file">
            <Input key={form.fileKey} id="csvFile" type="file" accept=".csv,text/csv" onChange={(e) => void form.readFile(e.target.files?.[0])} />
          </FormField>
          <FormField id="csv" label="Or paste the lines" error={fieldError('csv')}>
            <Textarea id="csv" rows={8} className="font-mono" value={fields.csv} onChange={(e) => form.set({ csv: e.target.value })} placeholder={RATE_FILE_PLACEHOLDER} />
          </FormField>
          <ImportNote />
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => void form.submit()} disabled={form.pending || blocked !== null} aria-describedby={blocked ? reasonId : undefined} data-testid="rate-import-submit">
              Import
            </Button>
            <Button asChild variant="outline">
              <Link to={back.to}>Cancel</Link>
            </Button>
            <DisabledReason id={reasonId} reason={blocked} />
          </div>
        </div>
      </Section>
      {shownImport && <RateImportStatus importId={shownImport} timezone={refs.timezone} />}
      {form.dialog}
    </Page>
  );
}
