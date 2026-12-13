import { useState } from 'react';
import { useExportJob } from '@/api/v2/queries/period-overview';
import { downloadExportFile, useExportApprovedRevision } from '@/api/v2/queries/period-workflow';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { exportFileName } from '@/features/ux-kit/format/export-file-name';
import { labelOf } from '@/features/ux-kit/labels';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { saveBlob } from '@/features/ux-kit/save-blob';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { createLogger } from '@/lib/logger';
import { EditorProblem } from '../editor/editor-problem';
import { periodRefOf } from '../hooks/use-draft-editor';
import { issueText } from '../model/problem-text';
import { workflowProblemOf, type WorkflowProblem } from '../model/workflow-errors';

const log = createLogger('periodExportDialog');

export type ExportFormat = 'csv' | 'pdf';

const STATE_LABELS: Readonly<Record<string, string>> = { queued: 'Waiting', running: 'Running', completed: 'Ready', failed: 'Failed', expired: 'Expired', cancelled: 'Cancelled' };

/** Why the shown revision cannot be exported (invariant 19: approved figures only); null for an approved one. */
export function exportBlockedReason(view: Pick<ReconciliationView, 'revision' | 'publishedRevision'>): string | null {
  if (view.revision.lifecycle === 'approved') return null;
  return view.publishedRevision === null ? 'Exports carry approved figures only: no revision is approved yet.' : 'Exports carry approved figures only: show the approved revision.';
}

/** The approved revision's loss-line export (a server job): start it in a format, follow it, download the file. */
export function useLossLinesExport(view: ReconciliationView) {
  const create = useExportApprovedRevision();
  const [current, setCurrent] = useState<{ id: string | null; format: ExportFormat } | null>(null);
  const [problem, setProblem] = useState<WorkflowProblem | null>(null);
  const job = useExportJob(current?.id ?? null);
  const start = (format: ExportFormat) => {
    setProblem(null);
    setCurrent({ id: null, format });
    create.submit({ period: periodRefOf(view), revisionId: view.revision.id, format }).then(
      (accepted) => setCurrent({ id: accepted.jobId, format }),
      (error: unknown) => setProblem(workflowProblemOf(error)),
    );
  };
  const download = async () => {
    if (!current?.id) return;
    try {
      saveBlob(await downloadExportFile(current.id), exportFileName(['loss-lines', current.id], current.format));
    } catch (error) {
      log.warn('export download refused', { exportId: current.id });
      setProblem(workflowProblemOf(error));
    }
  };
  return { format: current?.format ?? null, job: job.data ?? null, problem, start, download, close: () => setCurrent(null) };
}

type LossLinesExport = ReturnType<typeof useLossLinesExport>;

/** The job's state, row count and expiry; its checksum under "Details"; a failure in words. */
function JobState({ job, timezone }: { job: NonNullable<LossLinesExport['job']>; timezone: string }) {
  const { number } = useNumberFormat();
  return (
    <div className="space-y-1 text-sm" data-testid="export-job" data-state={job.state}>
      <p role="status">
        {labelOf(STATE_LABELS, job.state)}
        {job.rowCount !== null ? ` · ${number(job.rowCount)} rows` : ''}
        {job.expiresAt ? (
          <>
            {' '}
            · available until <PlantTime iso={job.expiresAt} tz={timezone} short />
          </>
        ) : null}
      </p>
      {job.contentHash && <p className="break-all text-xs text-muted-foreground" data-testid="export-hash">SHA-256 {job.contentHash}</p>}
      {job.error && <p className="text-destructive">{issueText(job.error)}</p>}
    </div>
  );
}

/**
 * The export of the approved loss lines (owner P02 D5: the header's More menu starts it), as a small dialog that follows
 * the server job and offers the file once ready.
 */
export function ExportDialog({ exporter, timezone }: { exporter: LossLinesExport; timezone: string }) {
  const { format, job, problem } = exporter;
  const ready = job?.state === 'completed';
  return (
    <DialogShell
      open={format !== null}
      onOpenChange={(open) => !open && exporter.close()}
      title="Export approved loss lines"
      subtitle={format?.toUpperCase()}
      testId="export-dialog"
      footer={
        <Button data-testid="export-download" disabled={!ready} onClick={() => void exporter.download()}>
          Download {format?.toUpperCase()}
        </Button>
      }
    >
      {job ? <JobState job={job} timezone={timezone} /> : <p className="text-sm" role="status">Starting…</p>}
      {problem && <EditorProblem problem={problem} />}
    </DialogShell>
  );
}
