import {
  ReportSection,
  ReportTable,
} from '../../../exports/report/report-document';
import {
  DowntimeReportQueryDto,
  ReportWindowQueryDto,
} from '../../reports/kpi-reports-v2.dto';
import {
  DowntimeReportView,
  KpiAggregateView,
  OeeReportView,
  ReportGroupView,
} from '../../reports/kpi-reports-v2.view';
import { resolveReportScope } from '../../reports/report-scope';
import { documentOf, oeeKpis } from './document-parts';
import {
  BuildInput,
  BuiltReport,
  oeeQuery,
  ReportKind,
  windowOf,
} from './report-kind';

/** The Reports page column order: OEE, Availability, Performance, Quality, then any other metric. */
const ORDER = ['oee', 'availability', 'performance', 'quality'];
const METRIC_LABELS: Readonly<Record<string, string>> = {
  oee: 'OEE',
  availability: 'Availability',
  performance: 'Performance',
  quality: 'Quality',
};

const rank = (metric: string) => {
  const index = ORDER.indexOf(metric.replace('reconciled_', ''));
  return index === -1 ? ORDER.length : index;
};

/** The server's metric keys in the page's column order (only the columns move; nothing is computed). */
export function oeeColumnOrder(total: readonly KpiAggregateView[]): string[] {
  return total
    .map((view, index) => ({ metric: view.metric, index }))
    .sort((a, b) => rank(a.metric) - rank(b.metric) || a.index - b.index)
    .map((entry) => entry.metric);
}

const NO_PLAN = 'No approved plan or declared target';

/** The row's note: no plan, or the one reason every figure of the row is missing. */
function rowNote(group: ReportGroupView, metrics: readonly string[]): string {
  if (group.noApprovedPlan) return NO_PLAN;
  const views = metrics.map((m) => group.metrics.find((v) => v.metric === m));
  if (views.some((v) => (v?.value ?? null) !== null)) return '';
  const reasons = new Set(views.map((v) => v?.reason ?? 'no data'));
  return reasons.size === 1
    ? `Not available: ${[...reasons][0].replace(/_/g, ' ')}`
    : '';
}

/** OEE per plant date (the page's "OEE by day" card). */
export function oeeDayTable(view: OeeReportView): ReportTable {
  const metrics = oeeColumnOrder(view.total);
  const label = (m: string) => METRIC_LABELS[m.replace('reconciled_', '')] ?? m;
  return {
    kind: 'table',
    title: `${view.label} by day`,
    note: view.readingsLabel ? `OEE ${view.readingsLabel}.` : undefined,
    sheet: 'OEE by day',
    columns: [
      { label: 'Plant date', type: 'date' },
      ...metrics.map((m) => ({ label: label(m), type: 'percent' as const })),
      { label: 'Note', type: 'text', width: 1.8 },
    ],
    rows: view.groups.map((g) => [
      g.key,
      ...metrics.map(
        (m) => g.metrics.find((v) => v.metric === m)?.value ?? null,
      ),
      rowNote(g, metrics),
    ]),
  };
}

/** Allocated downtime per reason in the server's (Pareto) order. */
export function downtimeReasonTable(view: DowntimeReportView): ReportTable {
  return {
    kind: 'table',
    title: 'Downtime by reason',
    sheet: 'Downtime by reason',
    columns: [
      { label: 'Reason', type: 'text', width: 2.6 },
      { label: 'Downtime', type: 'duration' },
      { label: 'Share', type: 'percent' },
      { label: 'Periods', type: 'number', places: 0 },
    ],
    rows: view.groups.map((g) => [
      g.label ?? (g.key ? 'Unknown' : 'Not coded'),
      g.value,
      g.share,
      g.periods,
    ]),
  };
}

/** The "OEE and downtime" report as a document: OEE of the window, OEE per plant date, downtime by reason. */
async function build(
  input: BuildInput<ReportWindowQueryDto>,
): Promise<BuiltReport> {
  const { manager, context, query, services, money } = input;
  const scope = await resolveReportScope(manager, context, query);
  const [oee, downtime] = await Promise.all([
    services.kpi.oee(context, oeeQuery(query, 'day')),
    services.kpi.downtime(
      context,
      Object.assign(new DowntimeReportQueryDto(), windowOf(query), {
        groupBy: 'reason' as const,
      }),
    ),
  ]);
  const sections: ReportSection[] = [
    oeeKpis(oee.data.label, oee.data.total),
    oeeDayTable(oee.data),
    downtimeReasonTable(downtime.data),
  ];
  const document = await documentOf(
    manager,
    scope,
    {
      kind: 'production',
      title: 'OEE and downtime',
      subtitle: 'OEE per plant date and downtime by reason',
      money,
    },
    { sections, responses: [oee, downtime] },
  );
  return { document, unitIds: scope.unitIds };
}

export const PRODUCTION_REPORT: ReportKind<ReportWindowQueryDto> = {
  query: ReportWindowQueryDto,
  build,
};
