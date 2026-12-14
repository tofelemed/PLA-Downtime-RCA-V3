import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useRcaActions } from '@/api/v2/queries/rca-cases';
import type { RcaActionView } from '@/api/v2/types/rca';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, type DataTableEmpty } from '@/features/ux-kit/data-table';
import { useUserNames } from '@/features/ux-kit/labels';
import { RCA_ACTION_STATUS_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useActionStatusChange } from '../../actions/use-action-status-change';
import { useCanWriteRca } from '../../actions/use-can-write-rca';
import { ACTIONS_ANCHOR, actionPathOf, newActionPathOf } from '../../model/action-anchor';
import { ACTION_STATUSES } from '../../model/action-queue-filters';
import { RcaErrorAlert } from '../../components/rca-error-alert';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { actionColumns } from './action-columns';

const ANY_STATUS = '';
const STATUS_FILTER = [ANY_STATUS, ...ACTION_STATUSES] as const;
type StatusFilter = (typeof STATUS_FILTER)[number];
const statusWord = (value: StatusFilter) => (value === ANY_STATUS ? 'All statuses' : RCA_ACTION_STATUS_LABELS[value]);

function emptyOf(total: number, clear: () => void): DataTableEmpty {
  if (total > 0) return { title: 'No actions', text: 'None matches the filter.', action: <Button type="button" variant="secondary" onClick={clear}>Clear filter</Button> };
  return { title: 'No actions', text: 'No actions yet.' };
}

/** "Add action" (primary) for RCA writers on an open investigation: the step form. */
function AddAction({ to }: { to: string }) {
  return (
    <Button asChild>
      <Link to={to} data-testid="add-action-link">
        Add action
      </Link>
    </Button>
  );
}

/**
 * The investigation's actions (P03 D9): one table, the Status filter in the card head and "Add action" at its end; the
 * whole row opens the action's record page; owners and writers keep the row's status select. The card stays the
 * deep-link target `#rca-actions`.
 */
export function ActionsSection() {
  const { rca, basePath } = useCaseWorkspace();
  const canWriteRca = useCanWriteRca();
  const navigate = useNavigate();
  const query = useRcaActions(rca.id);
  const status = useActionStatusChange();
  const [filter, setFilter] = useState<StatusFilter>(ANY_STATUS);
  const all = useMemo(() => query.data ?? [], [query.data]);
  const rows = useMemo(() => (filter === ANY_STATUS ? all : all.filter((action) => action.status === filter)), [all, filter]);
  const users = useUserNames(all.map((action) => action.ownerId));
  const { shortDay } = useRcaFormat();
  const columns = useMemo(() => actionColumns({ owner: users.nameOf, day: shortDay, onStatus: status.change }), [users.nameOf, shortDay, status.change]);
  return (
    <Section
      framed
      title="Actions"
      id={ACTIONS_ANCHOR}
      className="scroll-mt-24"
      attributes={{ 'data-testid': 'actions-card' }}
      filters={<BandSelect<StatusFilter> id="action-status-filter" label="Status" value={filter} options={STATUS_FILTER} labelOf={statusWord} onChange={(value) => setFilter(value)} />}
      actions={canWriteRca ? <AddAction to={newActionPathOf(basePath)} /> : undefined}
    >
      {status.error ? <RcaErrorAlert error={status.error} /> : null}
      <DataTable
        caption="Actions"
        columns={columns}
        rows={rows}
        getRowKey={(row: RcaActionView) => row.id}
        status={{ isLoading: query.isLoading, isError: query.isError, error: query.error, onRetry: () => void query.refetch() }}
        empty={emptyOf(all.length, () => setFilter(ANY_STATUS))}
        onRowClick={(row) => navigate(actionPathOf(basePath, row.id))}
        rowLabel={(row) => `Open action ${row.title}`}
      />
      {status.dialog}
    </Section>
  );
}
