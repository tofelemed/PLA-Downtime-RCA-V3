import { useApprovalActions } from '@/api/v2/queries/period-overview';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { historyColumns, historyStackedColumns } from '@/features/plan-dashboard/workflow/history-columns';
import { DataTable } from '@/features/ux-kit/data-table';
import { useUserNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';

/**
 * "Revision history": the period's workflow actions, newest first, with the period page's own columns (When, Action,
 * State, By, Reason); stacked rows below 640 px.
 */
export function RevisionHistoryCard({ periodId }: { periodId: string }) {
  const actions = useApprovalActions(periodId);
  const users = useUserNames();
  const userId = useCurrentUserId();
  const { timezone } = usePlantTimezone();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const context = { timezone, userId, nameOf: users.nameOf };
  return (
    <Section framed title="Revision history" headingLevel={3}>
      <div data-testid="approval-revision-history">
        <DataTable
          caption="Revision history"
          columns={(wide ? historyColumns : historyStackedColumns)(context)}
          rows={actions.data?.items ?? []}
          getRowKey={(action) => action.id}
          status={{ isLoading: actions.isLoading, isError: actions.isError, error: actions.error, onRetry: () => void actions.refetch() }}
          empty={{ title: 'No workflow actions yet' }}
          density="compact"
        />
      </div>
    </Section>
  );
}
