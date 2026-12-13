import { useApprovalActions } from '@/api/v2/queries/period-overview';
import { useRestatement } from '@/api/v2/queries/restatement';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { DataTable } from '@/features/ux-kit/data-table';
import { useUserNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { cn } from '@/lib/utils';
import { RestatementPanel } from '../restatement/restatement-panel';
import { ChangeProposalsPanel } from './change-proposals-panel';
import { historyColumns, historyStackedColumns } from './history-columns';

export interface PeriodHistoryProps {
  view: ReconciliationView;
  timezone: string;
}

/** Whether the shown revision restates an approved one and the server has its restatement (the card shows then). */
function useHasRestatement(view: ReconciliationView): boolean {
  const query = useRestatement(view.revision.supersedesId ? view.periodId : null, view.revision.revision);
  return Boolean(query.data);
}

/**
 * The History tab (owner P02): the revision history (approval actions, newest first), then the change proposals beside
 * the restatement of the approved revision (finance's posting decision), each a framed card without help. The export
 * of approved loss lines is the header's (D5). Below 640 px each action is a stacked row (10.9, X16).
 */
export function PeriodHistory({ view, timezone }: PeriodHistoryProps) {
  const actions = useApprovalActions(view.periodId);
  const users = useUserNames();
  const userId = useCurrentUserId();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const restated = useHasRestatement(view);
  const context = { timezone, userId, nameOf: users.nameOf };
  return (
    <div className="space-y-4">
      <Section framed title="Revision history" headingLevel={3}>
        <div data-testid="revision-history">
          <DataTable
            caption="Revision history"
            columns={(wide ? historyColumns : historyStackedColumns)(context)}
            rows={actions.data?.items ?? []}
            getRowKey={(a) => a.id}
            status={{ isLoading: actions.isLoading, isError: actions.isError, error: actions.error }}
            empty={{ text: 'No workflow actions' }}
            density="compact"
          />
        </div>
      </Section>
      <div className={cn('grid items-start gap-4', restated && 'xl:grid-cols-2')}>
        <ChangeProposalsPanel view={view} timezone={timezone} />
        <RestatementPanel view={view} />
      </div>
    </div>
  );
}
