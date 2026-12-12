import {
  ReportKpis,
  ReportSection,
  ReportTable,
} from '../../../exports/report/report-document';
import { ReconciliationStatusQueryDto } from '../../pla-reports/pla-reports.dto';
import { ReconciliationStatusView } from '../../pla-reports/reconciliation-status';
import { resolveReportScope } from '../../reports/report-scope';
import { documentOf } from './document-parts';
import { labelOf, RESIDUAL_LABELS, WORKFLOW_LABELS } from './pla-labels';
import { BuildInput, BuiltReport, ReportKind } from './report-kind';

const count = (label: string, value: number) => ({
  label,
  value,
  type: 'number' as const,
  places: 0,
});

function statusKpis(view: ReconciliationStatusView): ReportKpis {
  return {
    kind: 'kpis',
    title: 'Reconciliation status and age',
    items: [
      count('Periods', view.periods),
      count('Overdue', view.overdueCount),
      count('Waiting for data', view.waitingForData),
      count('Escalated after rejections', view.rejectionEscalated),
    ],
  };
}

const countTable = (
  title: string,
  group: string,
  rows: ReadonlyArray<[string, number]>,
): ReportTable => ({
  kind: 'table',
  title,
  sheet: title,
  columns: [
    { label: group, type: 'text', width: 2 },
    { label: 'Periods', type: 'number', places: 0 },
  ],
  rows: rows.map(([label, periods]) => [label, periods]),
});

/** The page's count rows: workflow, unaccounted state, age of the periods not approved. */
function countTables(view: ReconciliationStatusView): ReportTable[] {
  return [
    countTable(
      'Workflow',
      'State',
      view.workflow.map((w) => [labelOf(WORKFLOW_LABELS, w.state), w.periods]),
    ),
    countTable(
      'Unaccounted',
      'State',
      view.residual.map((r) => [labelOf(RESIDUAL_LABELS, r.state), r.periods]),
    ),
    countTable(
      'Age (not approved)',
      'Age',
      view.ages.map((a) => [a.label, a.periods]),
    ),
  ];
}

/** The overdue periods (the 50 oldest the server lists): unit, period, age, state, unaccounted state. */
export function overdueTable(view: ReconciliationStatusView): ReportTable {
  const listed = view.overdue.length;
  const cut = view.overdueCount > listed ? `, the ${listed} oldest` : '';
  return {
    kind: 'table',
    title: `Overdue (${view.overdueCount}${cut})`,
    note: `Overdue = not submitted ${view.sla.submitWithinHours} h or not approved ${view.sla.approveWithinHours} h after the production day ended (time waiting for data not counted).`,
    sheet: 'Overdue',
    columns: [
      { label: 'Unit', type: 'text', width: 1.4 },
      { label: 'Plant date', type: 'date' },
      { label: 'Shift', type: 'text', width: 0.6 },
      { label: 'Start', type: 'datetime' },
      { label: 'Age', type: 'duration' },
      { label: 'State', type: 'text', width: 1.4 },
      { label: 'Revision', type: 'number', places: 0, width: 0.6 },
      { label: 'Unaccounted', type: 'text', width: 1.2 },
    ],
    rows: view.overdue.map((r) => [
      r.unitName ?? 'Unknown unit',
      r.localDate,
      r.shiftName,
      r.utcStart,
      r.ageSeconds,
      labelOf(WORKFLOW_LABELS, r.workflowState),
      r.revision,
      labelOf(RESIDUAL_LABELS, r.residualState ?? 'not_computable'),
    ]),
  };
}

/** The Reconciliation report as a document: status counts, age of the periods not approved, overdue periods. */
async function build(
  input: BuildInput<ReconciliationStatusQueryDto>,
): Promise<BuiltReport> {
  const { manager, context, query, services, money } = input;
  const scope = await resolveReportScope(manager, context, query);
  const status = await services.pla.reconciliationStatus(context, query);
  const view = status.data;
  const sections: ReportSection[] = [
    statusKpis(view),
    ...countTables(view),
    ...(view.periods > 0 ? [overdueTable(view)] : []),
  ];
  const document = await documentOf(
    manager,
    scope,
    {
      kind: 'reconciliation',
      title: 'Reconciliation status and age',
      subtitle:
        'Periods by workflow and unaccounted state, age of the periods not approved, and the overdue periods',
      money,
    },
    { sections, responses: [status] },
  );
  return { document, unitIds: scope.unitIds };
}

export const RECONCILIATION_REPORT: ReportKind<ReconciliationStatusQueryDto> = {
  query: ReconciliationStatusQueryDto,
  build,
};
