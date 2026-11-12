import { useId, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useCreateExport } from '@/api/v2/queries/exports';
import { useExportJob } from '@/api/v2/queries/period-overview';
import { downloadExportFile } from '@/api/v2/queries/period-workflow';
import type { ExportRequest } from '@/api/v2/queries/reports';
import { Button } from '@/components/ui/button';
import { createLogger } from '@/lib/logger';
import { ActionIcon } from '@/lib/icons';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { labelOf } from '@/features/ux-kit/labels';
import { exportFileName, plantFileDay } from '@/features/ux-kit/format/export-file-name';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { saveBlob } from '@/features/ux-kit/save-blob';
import { useDisplayCurrency } from '@/features/display-currency/use-display-currency';
import { EXPORT_STATE_LABELS } from '../model/display';

const log = createLogger('plaAnalyticsExport');

export interface ScopeExportProps {
  /** the export of exactly the shown scope, or null while the figures are provisional */
  request: ExportRequest | null;
  label: string;
  timezone: string;
  /** csv (default): every column; pdf: a printable report in the plant calendar and the display currency */
  format?: 'csv' | 'pdf';
  testId?: string;
  /** why there is no request (`exportBlockedReason`): the disabled button's tooltip and accessible description */
  disabledReason?: string | null;
  /** id of a reason the page shows once for several exports (then none is shown here) */
  reasonShownAt?: string;
}

interface ExportStartProps {
  /** no request yet, or one already being queued: the button stays focusable and does nothing */
  blocked: boolean;
  /** why it is blocked, said here when the page does not say it once for several exports */
  ownReason: string | null;
  reasonId: string;
  described: boolean;
  onStart: () => void;
  testId: string;
  children: ReactNode;
}

/** The export button: focusable while blocked, so keyboard and touch users reach the reason (UI review 1.5, X9; as StatementExport). */
function ExportStart({ blocked, ownReason, reasonId, described, onStart, testId, children }: ExportStartProps) {
  return (
    <span title={ownReason ?? undefined} data-testid={`${testId}-reason`}>
      <Button
        size="sm"
        variant="outline"
        aria-disabled={blocked || undefined}
        className={cn(blocked && 'cursor-not-allowed opacity-50')}
        title={ownReason ?? undefined}
        aria-describedby={described ? reasonId : undefined}
        onClick={onStart}
        data-testid={`${testId}-start`}
      >
        {children}
      </Button>
      {ownReason && <span id={reasonId} className="sr-only">{ownReason}</span>}
    </span>
  );
}

const DISABLED_HINT = 'Exports contain approved figures only: choose approved revisions only, for dates whose periods are all approved.';

/**
 * Asynchronous export of the shown scope (2.9 job, AN03): queued with the page's window and units, polled
 * until done, then the file is downloaded: CSV (header: generated time, status, revision and run per row) or
 * PDF (rendered on the server in the plant calendar, money in the user's display currency). Failures read
 * in plain language.
 */
export function ScopeExport({ request: base, label, timezone, format = 'csv', testId = 'scope-export', disabledReason, reasonShownAt }: ScopeExportProps) {
  const ownId = useId();
  const reasonId = reasonShownAt ?? ownId;
  const reason = base ? null : (disabledReason ?? DISABLED_HINT);
  const { currency } = useDisplayCurrency();
  const request: ExportRequest | null = base && format === 'pdf' ? { ...base, format: 'pdf', currency } : base;
  const exporter = useCreateExport();
  const [jobId, setJobId] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const job = useExportJob(jobId);
  const start = async () => {
    if (!request || exporter.isPending) return;
    setFailure(null);
    try {
      setJobId((await exporter.submit(request)).jobId);
    } catch (error) {
      log.warn('export refused', { reportType: request.reportType });
      setFailure(error);
    }
  };
  const download = async () => {
    if (!jobId) return;
    try {
      saveBlob(await downloadExportFile(jobId), exportFileName([request?.reportType ?? 'export', plantFileDay(request?.from, timezone, '')], format));
    } catch (error) {
      setFailure(error);
    }
  };
  const data = job.data;
  const { number } = useNumberFormat();
  return (
    <div className="space-y-1 text-sm" data-testid={testId} data-request={request ? JSON.stringify(request) : ''}>
      <ExportStart blocked={!request || exporter.isPending} ownReason={reasonShownAt ? null : reason} reasonId={reasonId} described={reason !== null} onStart={() => void start()} testId={testId}>
        <ActionIcon.export className="mr-1 h-4 w-4" aria-hidden="true" />
        {label} ({format.toUpperCase()})
      </ExportStart>
      {data && (
        <p data-testid={`${testId}-job`} data-state={data.state} role="status">
          Export {labelOf(EXPORT_STATE_LABELS, data.state)}
          {data.rowCount !== null ? ` · ${number(data.rowCount)} rows` : ''}
          {data.finishedAt && (
            <>
              {' '}
              · generated <PlantTime iso={data.finishedAt} tz={timezone} withDate />
            </>
          )}
          {data.state === 'completed' && (
            <Button size="sm" variant="link" onClick={() => void download()} data-testid={`${testId}-download`}>
              Download
            </Button>
          )}
        </p>
      )}
      {data?.error && <FriendlyErrorAlert error={data.error.message} title="The export failed" />}
      {failure !== null && <FriendlyErrorAlert error={failure} title="The export could not be started" />}
    </div>
  );
}
