import { Link, useNavigate, type To } from 'react-router-dom';
import type { OeeReportView, ReportGroupView } from '@/api/v2/types/reports';
import { type DigitSystem, useCalendarPreference } from '@/lib/dates';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { anyProvisional, ProvisionalMark } from '@/features/ux-kit/report-look';
import { NO_COVER_TEXT, NoPlanLink } from '@/features/month-close/components/no-plan-notice';
import { useReportColumns } from '../reports/report-columns';
import { findKpi, inSentence, kpiText, OEE_METRIC_LABELS } from '../model/display';
import { oeeColumnOrder } from '../model/oee-column-order';
import { reportText } from '../model/report-text';
import { oeeRowNote, rowHasNoFigures, type OeeRowNote } from '../model/oee-row-note';
import { useReportChrome } from './use-report-chrome';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';

export interface OeeGroupTableProps {
  report: OeeReportView;
  groupTitle: string;
  /** display name of a group key (unit / product names, a formatted date — never a UUID) */
  labelOf: (key: string | null) => string;
  testId: string;
  /** the table's accessible caption (default: "<policy label> by <group>") */
  caption?: string;
  /** default true: rows the server marks provisional say so; false when the card's one marker covers them */
  rowMarks?: boolean;
  /**
   * where a group's row leads (e.g. a unit's loss events): the whole row is clickable and the name, in the row's own text
   * style, is its keyboard path (owner 13 Dec 2026: rows as the Overview's latest events); null = a plain row
   */
  rowLink?: (key: string | null) => To | null;
  /** opt-in (PLA pages, owner 13 Dec 2026: one value per cell): the row note is a "!" after the name, its text the hover */
  noteAsGlyph?: boolean;
  /**
   * default true: a row no approved plan or declared target covers says so with its "Plans ↗" link. Opt-in false (Reports, page 40 ruling 9):
   * the words stay, muted, and the card's note carries the link once
   */
  noPlanLink?: boolean;
  /** opt-in (Reports, page 40 ruling 16): below 640 px each group stacks (its name, then every figure by name) */
  stacked?: boolean;
}

const metricLabel = (metric: string) => OEE_METRIC_LABELS[metric.replace('reconciled_', '')] ?? metric;

type OeeGroup = ReportGroupView;

function GroupName({ label, to }: { label: string; to: To | null }) {
  if (!to) return <>{label}</>;
  return (
    <Link to={to} className="text-inherit no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" title="Show the records behind this row">
      {label}
    </Link>
  );
}

function RowNote({ note, noPlanLink, asGlyph }: { note: OeeRowNote; noPlanLink: boolean; asGlyph: boolean }) {
  if (!note) return null;
  if (asGlyph) return <WarnGlyph text={note.kind === 'no-plan' ? NO_COVER_TEXT : note.text} testId="oee-row-note" className="ms-1.5" />;
  const noPlan = noPlanLink ? <NoPlanLink text={NO_COVER_TEXT} /> : <span className="text-muted-foreground">{NO_COVER_TEXT}</span>;
  return <span className="block whitespace-normal text-xs" data-testid="oee-row-note">{note.kind === 'no-plan' ? noPlan : <span className="text-muted-foreground">{note.text}</span>}</span>;
}

interface ColumnsInput {
  metrics: readonly string[];
  groupTitle: string;
  labelOf: OeeGroupTableProps['labelOf'];
  digits: DigitSystem;
  rowMarks: boolean;
  rowLink?: OeeGroupTableProps['rowLink'];
  noPlanLink: boolean;
  noteAsGlyph: boolean;
}

function columnsOf({ metrics, groupTitle, labelOf, digits, rowMarks, rowLink, noPlanLink, noteAsGlyph }: ColumnsInput): Array<DataTableColumn<OeeGroup>> {
  return [
    {
      id: 'group',
      header: groupTitle,
      nowrap: true,
      cell: (group) => (
        <span data-testid="oee-group" data-key={group.key ?? ''}>
          <GroupName label={labelOf(group.key)} to={rowLink?.(group.key) ?? null} />
          <ProvisionalMark when={rowMarks && anyProvisional(group.metrics)} />
          <RowNote note={oeeRowNote(group, metrics, digits)} noPlanLink={noPlanLink} asGlyph={noteAsGlyph} />
        </span>
      ),
    },
    ...metrics.map<DataTableColumn<OeeGroup>>((metric) => ({
      id: metric,
      header: metricLabel(metric),
      align: 'right',
      cell: (group) => {
        const view = findKpi(group.metrics, metric);
        const said = oeeRowNote(group, metrics, digits) !== null && rowHasNoFigures(group, metrics);
        return (
          <span data-metric={metric} data-value={view?.value ?? ''}>
            {said ? <span aria-label="No figure (see the row note)">—</span> : kpiText(view, digits)}
          </span>
        );
      },
    })),
  ];
}

/** With `rowLink`, the whole row opens its target; the name's link stays the keyboard path (H-10). */
function useRowActivation(rowLink: OeeGroupTableProps['rowLink']) {
  const navigate = useNavigate();
  if (!rowLink) return {};
  return {
    onRowClick: (group: OeeGroup) => {
      const to = rowLink(group.key);
      if (to) navigate(to);
    },
    canActivateRow: (group: OeeGroup) => rowLink(group.key) !== null,
    rowsHaveLink: true,
  };
}

/**
 * OEE components per server group (20 per page): "Not available: <reason>" when the server has no value (T41),
 * said once per row when the whole row shares it or no approved plan or declared target covers the row (QA re-test N4). On the
 * Reports page and the PLA pages (`ReportChrome`) the columns read OEE, Availability, Performance, Quality and,
 * with Revision = Provisional, a row the server marks provisional says so (unless `rowMarks` is false). A host may
 * pass `rowLink` so each group's name opens the records behind it (page 4 ruling 9, page 5 ruling 6). Reports opts in to
 * stacked phone rows and a no-plan row without its link (page 40 rulings 9, 16); the PLA pages use neither.
 */
export function OeeGroupTable(props: OeeGroupTableProps) {
  const { report, groupTitle, labelOf, testId, caption, rowMarks = true, rowLink, noPlanLink = true, noteAsGlyph = false, stacked = false } = props;
  const { digits } = useCalendarPreference();
  const activation = useRowActivation(rowLink);
  const onReports = useReportChrome();
  const serverOrder = report.total.map((t) => t.metric);
  const metrics = onReports ? oeeColumnOrder(serverOrder) : serverOrder;
  const columns = columnsOf({ metrics, groupTitle, labelOf, digits, rowMarks, rowLink, noPlanLink, noteAsGlyph });
  const phoneColumns = useReportColumns(columns);
  return (
    <div data-testid={testId}>
      <DataTable
        caption={caption ?? `${onReports && report.label ? reportText(report.label) : report.label} by ${inSentence(groupTitle)}`}
        columns={stacked ? phoneColumns : columns}
        rows={report.groups}
        getRowKey={(group) => group.key ?? '-'}
        empty={{ text: 'No groups in this scope.' }}
        density="compact"
        {...activation}
      />
    </div>
  );
}
