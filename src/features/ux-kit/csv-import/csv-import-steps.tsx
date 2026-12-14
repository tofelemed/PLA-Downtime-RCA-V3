import { Link } from 'react-router-dom';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { ActionIcon } from '@/lib/icons';
import { CardHelp, HelpAfterTitle, type CardHelpContent } from '../card-help';
import { describeError } from '../errors';
import { FormField } from '../form-field';
import { StepForm, useSteps, type FormStep, type StepOutcome, type StepsState } from '../step-form';
import { csvTemplateText, downloadCsvTemplate, type CsvImporter } from './csv-import-model';
import { CsvProblemList } from './csv-problem-list';
import { useCsvImportSteps, type CsvImportStepsState } from './use-csv-import-steps';

export interface CsvImportStepsProps {
  /** prefix of the ids and test ids (`<id>-file`, `<id>-csv`, `<id>-template`) */
  id: string;
  /** the header row of the file, exactly as the import reads it */
  columns: readonly string[];
  /** the columns in plain words: the format rule behind the "?" of the expected columns */
  columnHelp: string;
  /** file name of the downloadable template, e.g. `failure-dictionary-template.csv` */
  templateName: string;
  /** a sample data line for the paste box's placeholder (example only, never sent) */
  example?: string;
  importer: CsvImporter;
  /** the list the import belongs to: Cancel goes back there, the result links to it */
  listPath: string;
  listLabel: string;
  onCancel: () => void;
}

type FileStepProps = Pick<CsvImportStepsProps, 'id' | 'columns' | 'columnHelp' | 'templateName' | 'example'> & { form: CsvImportStepsState };

const columnsHelp = (columnHelp: string): CardHelpContent => ({
  title: 'Expected columns',
  sections: [{ heading: 'The file', text: 'The first line names the columns exactly as shown; their order does not matter.' }, { heading: 'Columns', text: columnHelp }],
});

/** Step 1: the expected header line with its format rule and template, then a .csv file or the pasted rows. */
function FileStep({ id, columns, columnHelp, templateName, example, form }: FileStepProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <HelpAfterTitle title={<span className="text-sm font-medium">Expected columns</span>} help={<CardHelp cardTitle="Expected columns" content={columnsHelp(columnHelp)} />} />
        <div className="flex flex-wrap items-center gap-2">
          <code className="break-all rounded-md bg-muted px-3 py-1.5 text-xs">{csvTemplateText(columns).trim()}</code>
          <Button type="button" variant="secondary" size="sm" onClick={() => downloadCsvTemplate(templateName, columns)} data-testid={`${id}-template`}>
            <ActionIcon.export aria-hidden="true" />
            Template
          </Button>
        </div>
      </div>
      <FormField id={`${id}-file`} label="CSV file">
        <Input id={`${id}-file`} type="file" accept=".csv,text/csv" className="w-auto max-w-md" onChange={(e) => void form.readFile(e.target.files?.[0])} />
      </FormField>
      <FormField id={`${id}-csv`} label="Or paste the rows">
        <Textarea id={`${id}-csv`} rows={8} className="whitespace-pre-wrap break-all font-mono text-xs" value={form.text} onChange={(e) => form.setText(e.target.value)} placeholder={example ? `${columns.join(',')}\n${example}` : columns.join(',')} />
      </FormField>
    </div>
  );
}

/** Step 2: the dry run's counts, or the row problems / the refusal. */
function CheckStep({ form, lineLabel }: { form: CsvImportStepsState; lineLabel: string }) {
  const { dryRun } = form;
  return (
    <div className="space-y-2 text-sm" data-testid="csv-check-step">
      {dryRun.checking && <p role="status">Checking the rows…</p>}
      {dryRun.checked && <p role="status">{dryRun.checked.status}</p>}
      {dryRun.checkError !== null && dryRun.problems.length === 0 && <p role="alert" className="text-destructive">{describeError(dryRun.checkError).message}</p>}
      <CsvProblemList problems={dryRun.problems} label={lineLabel} />
    </div>
  );
}

/** Step 3: what is about to be imported, as label and value rows. */
function ConfirmStep({ form }: { form: CsvImportStepsState }) {
  return (
    <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[8rem_minmax(0,1fr)]" data-testid="csv-confirm-step">
      <dt className="text-muted-foreground">Rows from</dt>
      <dd>{form.fileName ?? 'Pasted rows'}</dd>
      <dt className="text-muted-foreground">Check</dt>
      <dd>{form.dryRun.checked?.status ?? 'Not checked'}</dd>
    </dl>
  );
}

interface OutcomeInput {
  form: CsvImportStepsState;
  listPath: string;
  listLabel: string;
  lineLabel: string;
  restart: () => void;
}

/** The result screen: the counts and the list, or the refusal with its row problems and the way back to the file. */
function outcomeOf({ form, listPath, listLabel, lineLabel, restart }: OutcomeInput): StepOutcome | null {
  const { result, failure, failureProblems } = form.stored;
  if (result) {
    return {
      kind: 'success',
      title: result.title,
      detail: result.recordLabel,
      actions: (
        <>
          <Button asChild><Link to={listPath}>{listLabel}</Link></Button>
          <Button type="button" variant="secondary" onClick={restart}>Import another file</Button>
        </>
      ),
    };
  }
  if (failure === null) return null;
  const detail = failureProblems.length ? <CsvProblemList problems={failureProblems} label={lineLabel} /> : describeError(failure).message;
  return { kind: 'error', title: 'The rows were refused; nothing was stored', detail, actions: <Button type="button" onClick={restart}>Back to the file</Button> };
}

/** Next on the file step runs the dry run, so the check step opens on its result. */
function withCheckOnNext(state: StepsState, form: CsvImportStepsState): StepsState {
  return { ...state, next: () => { if (state.current === 0) void form.check(); state.next(); } };
}

/**
 * The shared CSV import as a step form (owner 14 Dec 2026): file → check (dry run, nothing stored) → confirm → the
 * success screen with the counts, or the failure screen with the row problems. Same importer calls as `CsvImportForm`.
 */
export function CsvImportSteps({ id, columns, columnHelp, templateName, example, importer, listPath, listLabel, onCancel }: CsvImportStepsProps) {
  const form = useCsvImportSteps(importer);
  const steps: FormStep[] = [
    { key: 'file', label: 'File', content: <FileStep id={id} columns={columns} columnHelp={columnHelp} templateName={templateName} example={example} form={form} />, blockedReason: form.fileBlocked },
    { key: 'check', label: 'Check', content: <CheckStep form={form} lineLabel={importer.lineLabel ?? 'Row'} />, blockedReason: form.dryRun.blocked },
    { key: 'confirm', label: 'Confirm', content: <ConfirmStep form={form} /> },
  ];
  const state = useSteps(steps.length);
  const restart = () => {
    if (form.stored.result) form.reset();
    else form.stored.clearFailure();
    state.goTo(0);
  };
  const outcome = outcomeOf({ form, listPath, listLabel, lineLabel: importer.lineLabel ?? 'Row', restart });
  return (
    <StepForm
      testId={`${id}-import`}
      steps={steps}
      state={withCheckOnNext(state, form)}
      submitLabel="Import"
      onSubmit={() => void form.submit()}
      submitting={importer.pending}
      onCancel={onCancel}
      outcome={outcome}
    />
  );
}
