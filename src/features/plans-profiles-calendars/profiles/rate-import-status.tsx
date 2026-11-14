import { useRateImportJob } from '@/api/v2/queries/profiles';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ERROR_MESSAGES, isHumanMessage } from '@/features/ux-kit/errors';
import { humanize } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { IMPORT_STATES, importCountsText } from '../model/rate-import';
import { RateImportDecision } from './rate-import-decision';

const KIND_LABELS: Record<string, string> = { budget: 'Budget', forecast: 'Forecast', mpc: 'MPC' };

interface ReportLine {
  line: number;
  code: string;
  message: string;
}

/** The server's message when it reads as a sentence, the mapped text of its code otherwise. */
const problemOf = (r: ReportLine) => ERROR_MESSAGES[r.code]?.text ?? (isHumanMessage(r.message, r.code) ? r.message : 'This line was not accepted.');

const COLUMNS: DataTableColumn<ReportLine>[] = [
  { id: 'line', header: 'Line', align: 'right', width: '5rem', cell: (r) => r.line },
  { id: 'problem', header: 'Problem', cell: problemOf },
];

function StateBadge({ state }: { state: string }) {
  const known = IMPORT_STATES[state] ?? { label: humanize(state), tone: 'neutral' as const };
  return (
    <StatusBadge tone={known.tone} icon={toneIcon(known.tone)} data-testid="rate-import-state">
      {known.label}
    </StatusBadge>
  );
}

/**
 * The Import status card (page 53 ruling 18; owner D24, Ask 53.2): the state as a status badge, the document and
 * revision, the counts in words (non-zero parts only), a return's reason, the second person's Approve… / Return…
 * while the import waits for approval, and the refused lines (20 per page).
 */
export function RateImportStatus({ importId, timezone }: { importId: string; timezone: string }) {
  const { number } = useNumberFormat();
  const job = useRateImportJob(importId);
  const view = job.data;
  return (
    <Section framed title="Import status">
      {!view ? (
        <p className="text-sm" role="status">
          Import accepted: waiting to start…
        </p>
      ) : (
        <div className="space-y-3 text-sm" data-testid="rate-import-status" data-state={view.state}>
          <p role="status" className="flex flex-wrap items-center gap-2">
            <StateBadge state={view.state} />
            <span>
              {KIND_LABELS[view.kind] ?? humanize(view.kind)} {view.externalId}, revision {view.revision}
            </span>
          </p>
          {view.counts && <p data-testid="rate-import-counts">{importCountsText(view.counts, (value) => number(value))}</p>}
          {view.state === 'returned' && view.returnReason && <p data-testid="rate-import-return-reason">Returned: {view.returnReason}</p>}
          <RateImportDecision view={view} timezone={timezone} onDecided={() => void job.refetch()} />
          {view.report.length > 0 && <DataTable caption="Refused lines" columns={COLUMNS} rows={view.report} getRowKey={(r) => `${r.line}-${r.code}`} density="compact" />}
        </div>
      )}
    </Section>
  );
}
