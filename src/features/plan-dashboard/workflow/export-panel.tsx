import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useExportJob } from '@/api/v2/queries/period-overview';
import { downloadExportFile, useExportApprovedRevision } from '@/api/v2/queries/period-workflow';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { createLogger } from '@/lib/logger';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { labelOf } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { exportFileName } from '@/features/ux-kit/format/export-file-name';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { saveBlob } from '@/features/ux-kit/save-blob';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useDisplayCurrency } from '@/features/display-currency/use-display-currency';
import { ActionIcon } from '@/lib/icons';
import { EditorProblem } from '../editor/editor-problem';
import { exportHelp } from '../model/history-card-help';
import { issueText } from '../model/problem-text';
import { periodRefOf } from '../hooks/use-draft-editor';
import { workflowProblemOf, WorkflowProblem } from '../model/workflow-errors';

const log = createLogger('planDashboardExport');

const EXPORT_STATE_LABELS: Readonly<Record<string, string>> = { queued: 'Waiting', running: 'Running', completed: 'Ready', failed: 'Failed', expired: 'Expired', cancelled: 'Cancelled' };

type ExportFormat = 'csv' | 'pdf';

/** The card's title and the buttons' accessible names: the rule (approved figures only) said once (UI review 10.16). */
const TITLE = 'Export approved loss lines';

type ExportJobView = NonNullable<ReturnType<typeof useExportJob>['data']>;

interface ExportJobProps {
  job: ExportJobView;
  format: ExportFormat;
  timezone: string;
  onDownload: () => void;
}

/** The job's progress, its file checksum behind "Details", the download once ready and a failure in words. */
function ExportJob({ job, format, timezone, onDownload }: ExportJobProps) {
  const { number } = useNumberFormat();
  return (
    <div className="space-y-1" data-testid="export-job" data-state={job.state}>
      <p role="status">
        Export {labelOf(EXPORT_STATE_LABELS, job.state).toLowerCase()}
        {job.rowCount !== null ? ` · ${number(job.rowCount)} rows` : ''}
        {job.expiresAt ? (
          <>
            {' '}
            · available until <PlantTime iso={job.expiresAt} tz={timezone} short />
          </>
        ) : null}
      </p>
      {job.contentHash && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">Details</summary>
          <p className="break-all" data-testid="export-hash">
            File checksum (SHA-256): {job.contentHash}
          </p>
        </details>
      )}
      {job.state === 'completed' && (
        <Button size="sm" data-testid="export-download" onClick={onDownload}>
          <ActionIcon.export className="h-4 w-4" aria-hidden="true" />
          Download {format.toUpperCase()}
        </Button>
      )}
      {job.error && <p className="text-destructive">{issueText(job.error)}</p>}
    </div>
  );
}

/**
 * Immutable export of the approved revision (background job), as CSV or as a PDF rendered on the server
 * (plant calendar, money in the user's display currency): progress, the download and the file checksum
 * behind "Details". With `disabledReason` (a revision that is not approved, page 10 ruling 23) both buttons are disabled
 * and say why. A framed card whose title says the rule once; the buttons read the format (UI review 10.16, X20).
 */
export function ExportPanel({ view, timezone, disabledReason = null }: { view: ReconciliationView; timezone: string; disabledReason?: string | null }) {
  const create = useExportApprovedRevision();
  const { currency } = useDisplayCurrency();
  // the job and its format change together: a new request hides the previous job, so its file is never
  // offered (or saved) under the format just requested
  const [current, setCurrent] = useState<{ id: string | null; format: ExportFormat }>({ id: null, format: 'csv' });
  const [problem, setProblem] = useState<WorkflowProblem | null>(null);
  const { id: exportId, format } = current;
  const job = useExportJob(exportId);
  const start = (next: ExportFormat) => {
    setCurrent({ id: null, format: next });
    return create.submit({ period: periodRefOf(view), revisionId: view.revision.id, format: next, currency }).then(
      (accepted) => setCurrent({ id: accepted.jobId, format: next }),
      (error: unknown) => setProblem(workflowProblemOf(error)),
    );
  };
  const download = async () => {
    if (!exportId) return;
    try {
      saveBlob(await downloadExportFile(exportId), exportFileName(['loss-lines', exportId], format));
    } catch (error) {
      log.warn('export download refused', { exportId });
      setProblem(workflowProblemOf(error));
    }
  };
  const data = job.data;
  const reasonId = useId();
  const blocked = { disabled: create.isPending || disabledReason !== null, 'aria-describedby': disabledReason ? reasonId : undefined };
  return (
    <Section framed title={TITLE} headingLevel={3} help={exportHelp()}>
      <div className="space-y-2 text-sm" data-testid="export-panel">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" data-testid="export-start" aria-label={`${TITLE} (CSV)`} {...blocked} onClick={() => void start('csv')}>
            <ActionIcon.export className="h-4 w-4" aria-hidden="true" />
            CSV
          </Button>
          <Button size="sm" variant="outline" data-testid="export-start-pdf" aria-label={`${TITLE} (PDF)`} {...blocked} onClick={() => void start('pdf')}>
            <ActionIcon.export className="h-4 w-4" aria-hidden="true" />
            PDF
          </Button>
        </div>
        <DisabledReason id={reasonId} reason={disabledReason} />
        {data && <ExportJob job={data} format={format} timezone={timezone} onDownload={() => void download()} />}
        {problem && <EditorProblem problem={problem} />}
      </div>
    </Section>
  );
}
