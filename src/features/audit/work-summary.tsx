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
import { labelledCounts, type LabelledCount } from './model/audit-counts';
import { workSummaryHelp } from './model/audit-help';

const SeriesChart = lazy(() => import('@/features/pla-analytics/charts/series-chart').then((m) => ({ default: m.SeriesChart })));

/** Investigation states have no label map of their own: their words are the stored states, humanized. */
const RCA_STATUS_WORDS: Readonly<Record<string, string>> = {};

function DayChart({ days, label }: { days: readonly ActivityDayView[]; label: string }) {
  const pref = useCalendarPreference();
  if (days.length === 0) return null;
  const rows = days.map((d) => ({ label: formatOperationalDate(d.day, pref), values: { count: String(d.count) } }));
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <SeriesChart rows={rows} series={[{ key: 'count', label }]} kind="bar" />
    </Suspense>
  );
}

/** "Open 3 · In progress 2" in the label maps' words, or "None" (page 63 ruling 11). */
function Counts({ title, items, labels }: { title: string; items: readonly ActivityCountView[]; labels: Readonly<Record<string, string>> }) {
  const { number } = useNumberFormat();
  const text = items.length === 0 ? 'None' : items.map((item) => `${labelOf(labels, item.key)} ${number(item.count)}`).join(' · ');
  return (
    <p className="flex flex-wrap gap-x-3 text-sm">
      <span className="w-24 text-muted-foreground">{title}</span>
      <span>{text}</span>
    </p>
  );
}

/** The list's own page as a small grey button in the card head, for readers who may open it (ruling 12, owner 14 Dec 2026). */
function ListExit({ to, label }: { to: string; label: string }) {
  const canReach = useCrumbReach();
  if (!canReach(to)) return null;
  return (
    <Button asChild size="sm" variant="secondary">
      <Link to={to}>{label}</Link>
    </Button>
  );
}

interface WorkItemsProps {
  title: string;
  testId: string;
  summary: WorkItemSummaryView;
  overdueLabel: string;
  statusLabels: Readonly<Record<string, string>>;
  exit: { to: string; label: string };
}

function WorkItems({ title, testId, summary, overdueLabel, statusLabels, exit }: WorkItemsProps) {
  const { number } = useNumberFormat();
  return (
    <Section framed title={title} actions={<ListExit {...exit} />} help={workSummaryHelp()} actionsBesideHelp attributes={{ 'data-testid': testId }}>
      <p className="text-sm" data-total={summary.total}>
        <strong>{number(summary.total)}</strong> created · <strong>{number(summary.open)}</strong> still open · <strong>{number(summary.overdue)}</strong> {overdueLabel}
      </p>
      <Counts title="Status" items={summary.byStatus} labels={statusLabels} />
      <Counts title="Priority" items={summary.byPriority} labels={TASK_PRIORITY_LABELS} />
      <DayChart days={summary.createdByDay} label="Created" />
    </Section>
  );
}

const COUNT_COLUMNS = (title: string, number: (value: number) => string): Array<DataTableColumn<LabelledCount>> => [
  { id: 'key', header: title, cell: (row) => row.label },
  { id: 'count', header: 'Entries', align: 'right', width: '6rem', cell: (row) => number(row.count) },
];
const NO_ENTRIES = { text: 'Nothing was recorded in this period.' };

function AuditActivity({ audit }: { audit: AuditActivitySummaryView }) {
  const { number } = useNumberFormat();
  return (
    <Section framed title="Audit activity" help={workSummaryHelp()} attributes={{ 'data-testid': 'report-audit-activity' }}>
      <p className="text-sm">{`${number(audit.total)} entries in this period`}</p>
      <DayChart days={audit.byDay} label="Entries" />
      <div className="grid gap-4 lg:grid-cols-2">
        <DataTable caption="Audit entries by action" columns={COUNT_COLUMNS('Action', number)} rows={labelledCounts(audit.byAction, actionLabel)} getRowKey={(row) => row.label} density="compact" empty={NO_ENTRIES} />
        <DataTable caption="Audit entries by record type" columns={COUNT_COLUMNS('Record type', number)} rows={labelledCounts(audit.byEntityType, entityLabel)} getRowKey={(row) => row.label} density="compact" empty={NO_ENTRIES} />
      </div>
    </Section>
  );
}

/**
 * Audit log › Work summary (page 63 rulings 11, 12): RCA cases and tasks created in the chosen dates by status and
 * priority with open and overdue counts, and — for those who may read the audit log — audit activity; all counted on
 * the server, days in the plant calendar. Each card links its list; the counts open no list (the help says why).
 */
export function WorkSummary({ window }: { window: { from: string; to: string } }) {
  const query = useActivitySummary(window);
  const data = query.data?.data;
  return (
    <div className="space-y-4" data-testid="report-work-summary">
      <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
        {data && (
          <>
            <div className="grid gap-4 xl:grid-cols-2">
              <WorkItems title="Investigations" testId="report-rca-summary" summary={data.rcaCases} overdueLabel="past their target date" statusLabels={RCA_STATUS_WORDS} exit={{ to: '/rca', label: 'RCA analysis' }} />
              <WorkItems title="Tasks" testId="report-task-summary" summary={data.tasks} overdueLabel="overdue" statusLabels={TASK_STATUS_LABELS} exit={{ to: '/tasks', label: 'Tasks' }} />
            </div>
            {data.audit && <AuditActivity audit={data.audit} />}
          </>
        )}
      </DataState>
    </div>
  );
}
