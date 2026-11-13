import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReconciliationQueue } from '@/api/v2/queries/period-sla';
import type { QueueItemView } from '@/api/v2/types/period-sla';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { withYearOutside } from '@/features/event-hub/model/list-date';
import { OverdueBadge } from '@/features/plan-dashboard/sla/sla-badges';
import { DataTable, ListPager, type DataTableProps } from '@/features/ux-kit/data-table';
import { EmptyMessage } from '@/features/ux-kit/data-table/data-table-states';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { HeadExitLink } from './head-exit-link';
import { periodsHelp } from './model/periods-help';
import { queuePeriodHref, queuePeriodText } from './model/queue-links';
import { groupQueueRows, type QueueGroup, type QueueGroupKey } from './my-queue-groups';
import { queueColumns, type QueueColumnOptions } from './queue-columns';

const TITLE = 'Periods waiting for you';
const EMPTY = { title: 'Nothing waiting for you', text: 'No ended period of the last two months needs your action.' };

type Format = Omit<QueueColumnOptions, 'group'>;
type Queue = ReturnType<typeof useReconciliationQueue>;

/** The plant's date options, whether a date carries its year (outside this plant year) and the narrow layout. */
function useQueueFormat() {
  const pref = useCalendarPreference();
  const { timezone } = usePlantTimezone();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [now] = useState(() => new Date().toISOString());
  return useMemo(() => {
    const dateOpts = { timeZone: timezone, ...pref };
    return { format: { wide, dateOpts, withYear: withYearOutside(dateOpts, now) } satisfies Format, now, timezone };
  }, [pref, timezone, wide, now]);
}

type TableProps = Omit<DataTableProps<QueueItemView>, 'getRowKey' | 'columns'> & { format: Format; group: QueueGroupKey };

/** One group's table: a row opens its period where its Period link leads (Ask 2); a row without its plan does not. */
function QueueTable({ format, group, ...props }: TableProps) {
  const navigate = useNavigate();
  return (
    <DataTable
      {...props}
      columns={queueColumns({ ...format, group })}
      getRowKey={(row) => row.periodId}
      onRowClick={(row) => {
        const href = queuePeriodHref(row);
        if (href) navigate(href);
      }}
      rowsHaveLink
      rowLabel={(row) => `Open the period ${queuePeriodText(row, format.dateOpts, format.withYear)}`}
    />
  );
}

/** A group: its h3 (Overdue is the warning badge, said once, ruling 5) and its table. */
function QueueGroupBlock({ group, format }: { group: QueueGroup; format: Format }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">{group.key === 'overdue' ? <OverdueBadge /> : group.title}</h3>
      <QueueTable caption={`${TITLE}: ${group.title}`} rows={group.rows} pager="none" format={format} group={group.key} />
    </div>
  );
}

/** Loading and error through the shared table states; the empty words without a table (QA N9); else the groups and the pager. */
function PeriodsBody({ queue, view }: { queue: Queue; view: ReturnType<typeof useQueueFormat> }) {
  const { rows, status, pager } = queue;
  if (status.isLoading || status.isError) return <QueueTable caption={TITLE} rows={[]} status={status} pager="none" format={view.format} group="later" />;
  if (rows.length === 0 && !pager.canPrevious) {
    return (
      <div className="rounded-md border px-4 py-10" data-testid="my-work-periods-empty">
        <EmptyMessage empty={EMPTY} />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {groupQueueRows(rows, view.now, view.timezone).map((group) => (
        <QueueGroupBlock key={group.key} group={group} format={view.format} />
      ))}
      <ListPager pager={pager} label={`${TITLE} pages`} />
    </div>
  );
}

/**
 * "My work" → Periods (SME R3 / R6, page 36 rulings 4–11, 20, 22): the periods the server picks and orders for the
 * reader, in one framed card grouped Overdue / Due today / Later, with "Pending approvals ↗" and the help in its head.
 */
export function MyPeriodsTab() {
  const { canReachApprovals } = useCapabilities();
  const queue = useReconciliationQueue();
  const view = useQueueFormat();
  const asOf = queue.query.data?.pages[queue.pager.pageIndex]?.asOf;
  const help = periodsHelp({ asOf: asOf ? formatShortDateTime(asOf, view.format.dateOpts, view.format.withYear(asOf)) : null });
  return (
    <Section
      framed
      titleHidden
      title={TITLE}
      actions={canReachApprovals ? <HeadExitLink to="/approvals" label="Pending approvals" /> : undefined}
      help={help}
      attributes={{ 'data-testid': 'my-work-periods' }}
    >
      <PeriodsBody queue={queue} view={view} />
    </Section>
  );
}
