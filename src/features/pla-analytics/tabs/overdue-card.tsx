import type { OverduePeriodView, ReconciliationStatusView } from '@/api/v2/types/pla-analytics';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ResidualBadge } from '@/features/ux-kit/residual-badge';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { WorkflowBadge } from '@/features/ux-kit/workflow-badge';
import { useCalendarPreference, type CalendarPreference } from '@/lib/dates';
import { ReportCard } from '../components/report-card';
import type { AnalyticsScope } from '../model/analytics-scope';
import { ageText } from '../model/display';
import { periodLabel } from '../model/period-label';
import { noPlanForAll, oneUnitScope, overdueTitle, windowCrossesYear } from '../model/reconciliation-card';
import { overdueCardHelp } from '../model/reconciliation-help';
import { NoPlanLine, PeriodCell } from './period-cells';

interface OverdueColumns {
  pref: CalendarPreference;
  timezone: string;
  /** the window crosses a year: period dates carry it */
  withYear: boolean;
  /** one unit in scope: the band names it, no Unit column */
  oneUnit: boolean;
  /** no row has a plan: said once above the table */
  quietNoPlan: boolean;
  /** PLA page: the first revision is the usual case, so only a later one is named */
  firstRevisionQuiet: boolean;
}

function revisionText(revision: number | null, firstRevisionQuiet: boolean): string {
  if (revision === null || (firstRevisionQuiet && revision === 1)) return '';
  return `· revision ${revision}`;
}

function columnsOf(opts: OverdueColumns): Array<DataTableColumn<OverduePeriodView>> {
  const label = (row: OverduePeriodView) => periodLabel(row, opts.timezone, opts.pref, opts.withYear);
  return [
    ...(opts.oneUnit ? [] : [{ id: 'unit', header: 'Unit', cell: (row: OverduePeriodView) => row.unitName ?? 'Unknown unit' }]),
    {
      id: 'period',
      header: 'Period',
      nowrap: true,
      cell: (row) => <PeriodCell label={label(row)} href={row.planId ? periodPath(row.planId, row.periodId) : null} periodId={row.periodId} testIds={{ link: 'overdue-link', label: 'overdue-period' }} quietNoPlan={opts.quietNoPlan} />,
    },
    {
      id: 'state',
      header: 'State',
      nowrap: true,
      cell: (row) => (
        <span className="inline-flex items-center gap-1.5">
          <WorkflowBadge state={row.workflowState} />
          {revisionText(row.revision, opts.firstRevisionQuiet) && <span className="text-xs text-muted-foreground">{revisionText(row.revision, opts.firstRevisionQuiet)}</span>}
        </span>
      ),
    },
    { id: 'residual', header: 'Unaccounted', cell: (row) => <ResidualBadge state={row.residualState} /> },
    { id: 'age', header: 'Age', align: 'right', nowrap: true, cell: (row) => ageText(row.ageSeconds, opts.pref.digits) },
  ];
}

export interface OverdueCardProps {
  data: ReconciliationStatusView;
  scope: AnalyticsScope;
  /** the PLA page: the card help and the quiet first revision (Reports keeps today's ⓘ-less card until its phase) */
  onPla: boolean;
}

/**
 * The overdue periods of the reconciliation SLA as their own card (page 6 ruling 5): count and truncation in the title,
 * the period cell opening its page, state and balance as badges, 20 rows a page; no Provisional mark (ruling 6).
 */
export function OverdueCard({ data, scope, onPla }: OverdueCardProps) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const { number } = useNumberFormat();
  const quietNoPlan = noPlanForAll(data.overdue);
  const columns = columnsOf({ pref, timezone: env.timezone, withYear: windowCrossesYear(scope), oneUnit: oneUnitScope(scope, env.units), quietNoPlan, firstRevisionQuiet: onPla });
  return (
    <ReportCard title={overdueTitle(data.overdueCount, data.overdue.length, number)} testId="pla-overdue" help={onPla ? overdueCardHelp(data.sla, data.overdueCount, data.overdue.length, number) : undefined}>
      {quietNoPlan && <NoPlanLine />}
      <DataTable caption="Overdue periods" columns={columns} rows={data.overdue} getRowKey={(row) => row.periodId} empty={{ text: 'Nothing overdue.' }} density="compact" />
    </ReportCard>
  );
}
