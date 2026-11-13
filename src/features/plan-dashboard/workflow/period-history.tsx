import { useApprovalActions } from '@/api/v2/queries/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { DataTable } from '@/features/ux-kit/data-table';
import { useUserNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { revisionHistoryHelp } from '../model/history-card-help';
import { ChangeProposalsPanel } from './change-proposals-panel';
import { ExportPanel } from './export-panel';
import { historyColumns, historyStackedColumns } from './history-columns';

export interface PeriodHistoryProps {
  view: ReconciliationView;
  timezone: string;
}

/**
 * Why the shown revision cannot be exported (page 10 ruling 23): exports carry approved figures only; the card shows
 * for every revision and says how to reach the approved one. Null for an approved revision.
 */
function exportBlockedReason(view: ReconciliationView): string | null {
  if (view.revision.lifecycle === 'approved') return null;
  return view.publishedRevision === null ? 'Exports carry approved figures only: no revision is approved yet.' : 'Exports carry approved figures only: choose “Approved revision” in the band.';
}

/**
 * Revision history (approval actions, newest first), open change proposals and the export of approved figures, each a
 * framed card (UI review X20). Below 640 px each action is a stacked row (10.9, X16).
 */
export function PeriodHistory({ view, timezone }: PeriodHistoryProps) {
  const actions = useApprovalActions(view.periodId);
  const users = useUserNames();
  const userId = useCurrentUserId();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const context = { timezone, userId, nameOf: users.nameOf };
  return (
    <div className="space-y-6">
      <Section framed title="Revision history" headingLevel={3} help={revisionHistoryHelp()}>
        <div data-testid="revision-history">
          <DataTable
            caption="Revision history"
            columns={(wide ? historyColumns : historyStackedColumns)(context)}
            rows={actions.data?.items ?? []}
            getRowKey={(a) => a.id}
            status={{ isLoading: actions.isLoading, isError: actions.isError, error: actions.error }}
            empty={{ text: 'No workflow actions yet.' }}
            density="compact"
          />
        </div>
      </Section>
      <ChangeProposalsPanel view={view} timezone={timezone} />
      <ExportPanel view={view} timezone={timezone} disabledReason={exportBlockedReason(view)} />
    </div>
  );
}
