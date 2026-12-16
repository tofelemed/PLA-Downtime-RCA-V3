import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useActivitySummary } from '@/api/v2/queries/activity-summary';
import type { ActivityCountView, ActivityDayView, AuditActivitySummaryView, WorkItemSummaryView } from '@/api/v2/types/activity-summary';
import { Skeleton } from '@/components/ui/skeleton';
import { formatOperationalDate, useCalendarPreference } from '@/lib/dates';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Button } from '@/features/ux-kit/controls/button';
import { labelOf, TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useCrumbReach } from '@/features/ux-kit/page-layout/crumb-reach';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { actionLabel, entityLabel } from './components/audit-columns';
import { WorkSummaryKpis } from './components/work-summary-kpis';
import { labelledCounts, type LabelledCount } from './model/audit-counts';
import { auditActivityHelp, workItemsHelp } from './model/audit-help';

const SeriesChart = lazy(() => import('@/features/pla-analytics/charts/series-chart').then((m) => ({ default: m.SeriesChart })));

/** Investigation states have no label map of their own: their words are the stored states, humanized. */
const RCA_STATUS_WORDS: Readonly<Record<string, string>> = {};

/** Counts per day are volumes, not losses: the neutral first series colour (industry practice: blue for throughput). */
function DayChart({ days, label }: { days: readonly ActivityDayView[]; label: string }) {
  const pref = useCalendarPreference();
  if (days.length === 0) return null;
  const rows = days.map((d) => ({ label: formatOperationalDate(d.day, pref), values: { count: String(d.count) } }));
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <SeriesChart rows={rows} series={[{ key: 'count', label }]} kind="bar" legend={false} />
    </Suspense>
  );
}

/** One breakdown as label · value rows, one value per row; "None" when nothing was created (page 63 ruling 11). */
function CountList({ title, items, labels }: { title: string; items: readonly ActivityCountView[]; labels: Readonly<Record<string, string>> }) {
  const { number } = useNumberFormat();
  return (
    <div className="space-y-1">
      <h3 className="text-xs font-semibold text-muted-foreground">{title}</h3>
      {items.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">None</p>
      ) : (
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 text-[13px]">
          {items.map((item) => (
            <div key={item.key} className="contents">
              <dt className="truncate" title={labelOf(labels, item.key)}>{labelOf(labels, item.key)}</dt>
              <dd className="text-right tabular-nums">{number(item.count)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** The list's own page as a grey button in the card head, for readers who may open it (ruling 12, owner 14 Dec 2026). */
function ListExit({ to, label }: { to: string; label: string }) {
  const canReach = useCrumbReach();
  if (!canReach(to)) return null;
  return (
    <Button asChild variant="secondary">
      <Link to={to}>{label}</Link>
    </Button>
  );
}

interface WorkItemsProps {
  kind: 'investigations' | 'tasks';
  summary: WorkItemSummaryView;
  statusLabels: Readonly<Record<string, string>>;
  exit: { to: string; label: string };
}

/** Investigations / Tasks: by status and by priority beside the created-per-day bars (totals are the KPI cards above). */
function WorkItems({ kind, summary, statusLabels, exit }: WorkItemsProps) {
  const title = kind === 'investigations' ? 'Investigations' : 'Tasks';
  const chart = summary.createdByDay.length > 0;
  return (
    <Section framed title={title} actions={<ListExit {...exit} />} help={workItemsHelp(kind)} actionsBesideHelp attributes={{ 'data-testid': kind === 'investigations' ? 'report-rca-summary' : 'report-task-summary' }}>
      <div className={chart ? 'grid gap-4 sm:grid-cols-[minmax(10rem,14rem)_minmax(0,1fr)]' : 'grid gap-4 sm:grid-cols-2'}>
        <div className={chart ? 'space-y-3' : 'contents'}>
          <CountList title="By status" items={summary.byStatus} labels={statusLabels} />
          <CountList title="By priority" items={summary.byPriority} labels={TASK_PRIORITY_LABELS} />
        </div>
        {chart && (
          <div className="min-w-0 space-y-1">
            <h3 className="text-xs font-semibold text-muted-foreground">Created per day</h3>
            <DayChart days={summary.createdByDay} label="Created" />
          </div>
        )}
      </div>
    </Section>
  );
}

const COUNT_COLUMNS = (title: string, number: (value: number) => string): Array<DataTableColumn<LabelledCount>> => [
  { id: 'key', header: title, cell: (row) => row.label },
  { id: 'count', header: 'Entries', align: 'right', width: '6rem', cell: (row) => number(row.count) },
];
const NO_ENTRIES = { text: 'Nothing was recorded in this period.' };

/** Audit activity: entries per day, then by action and by record type (the total is the KPI card above). */
function AuditActivity({ audit }: { audit: AuditActivitySummaryView }) {
  const { number } = useNumberFormat();
  return (
    <Section framed title="Audit activity" help={auditActivityHelp()} attributes={{ 'data-testid': 'report-audit-activity' }}>
      <div className={audit.byDay.length > 0 ? 'grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]' : 'grid gap-4 lg:grid-cols-2'}>
        {audit.byDay.length > 0 && (
          <div className="min-w-0">
            <DayChart days={audit.byDay} label="Entries" />
          </div>
        )}
        <DataTable caption="Audit entries by action" columns={COUNT_COLUMNS('Action', number)} rows={labelledCounts(audit.byAction, actionLabel)} getRowKey={(row) => row.label} density="compact" empty={NO_ENTRIES} />
        <DataTable caption="Audit entries by record type" columns={COUNT_COLUMNS('Record type', number)} rows={labelledCounts(audit.byEntityType, entityLabel)} getRowKey={(row) => row.label} density="compact" empty={NO_ENTRIES} />
      </div>
    </Section>
  );
}

/**
 * Audit log › Work summary (page 63 rulings 11, 12; owner 16 Dec 2026): the totals as KPI cards, then Investigations and
 * Tasks by status, priority and day, then — for those who may read the audit log — audit activity; all counted on the
 * server, days in the plant calendar. The window is the header's.
 */
export function WorkSummary({ window }: { window: { from: string; to: string } }) {
  const query = useActivitySummary(window);
  const data = query.data?.data;
  return (
    <div className="space-y-4" data-testid="report-work-summary">
      <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
        {data && (
          <>
            <WorkSummaryKpis data={data} />
            <div className="grid gap-4 xl:grid-cols-2">
              <WorkItems kind="investigations" summary={data.rcaCases} statusLabels={RCA_STATUS_WORDS} exit={{ to: '/rca', label: 'RCA analysis' }} />
              <WorkItems kind="tasks" summary={data.tasks} statusLabels={TASK_STATUS_LABELS} exit={{ to: '/tasks', label: 'Tasks' }} />
            </div>
            {data.audit && <AuditActivity audit={data.audit} />}
          </>
        )}
      </DataState>
    </div>
  );
}
