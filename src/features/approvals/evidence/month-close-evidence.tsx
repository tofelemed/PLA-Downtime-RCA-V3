import { useMonthClose } from '@/api/v2/queries/month-close';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { CloseDeadlines } from '@/features/month-close/components/close-deadlines';
import { CloseMateriality } from '@/features/month-close/components/close-materiality';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { MonthPrerequisitesCard } from './month-prerequisites-card';
import { MonthSignOffsCard } from './month-sign-offs-card';

/** The month the record closes, read once for the page (the decision card shares the cached read). */
const useItemMonth = (item: ApprovalItem) => useMonthClose(item.target.monthKey ?? 'current');

/** Beside the decision: the month's prerequisites, the server's counts. */
export function MonthCloseLead({ item }: { item: ApprovalItem }) {
  const query = useItemMonth(item);
  return (
    <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
      {query.data && <MonthPrerequisitesCard view={query.data} />}
    </DataState>
  );
}

/** Under the decision: the close status with its working-day deadlines and the materiality findings, beside the sign-offs. */
export function MonthCloseDetails({ item }: { item: ApprovalItem }) {
  const view = useItemMonth(item).data;
  if (!view) return null;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2" data-testid="month-close-evidence">
      <div className="min-w-0 space-y-4">
        <CloseDeadlines view={view} />
        <CloseMateriality view={view} />
      </div>
      <MonthSignOffsCard view={view} />
    </div>
  );
}
