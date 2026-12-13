import { Link, useNavigate, type To } from 'react-router-dom';
import type { LossTreeGroupView, LossTreeMetric, LossTreeTotalView } from '@/api/v2/types/pla-analytics';
import { DataTable, unitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { plural } from '@/features/ux-kit/format/plural';
import { type NumberFormat, useNumberFormat } from '@/features/ux-kit/use-number-format';
import { amountFigure, amountHeading, amountText, codePartOf, shareText } from '../model/display';
import { ValueFlags } from './value-flags';

export interface LossTableProps {
  groups: readonly LossTreeGroupView[];
  total: LossTreeTotalView | undefined;
  metric: LossTreeMetric;
  groupTitle: string;
  testId: string;
  /** drill-down of a row (events of its reason, unit or OEE component); null = no link for that row */
  rowLink?: (group: LossTreeGroupView) => To | null;
  /** why a row without a link has none (e.g. manual lines with no event): on hover of its name, and for screen readers */
  noLinkReason?: (group: LossTreeGroupView) => string | null;
  /** the valuation view in use, named beside the currency in the Amount heading (owner D11-5) */
  viewLabel?: string;
}

const groupLabel = (group: LossTreeGroupView) => group.label ?? (group.key ? 'Unknown code' : 'Not coded');

/** A reason label "CODE Name" split into its own Code and Name cells (owner 13 Dec 2026: one value per cell). */
const codeOf = (group: LossTreeGroupView) => codePartOf(groupLabel(group))?.code ?? null;
const nameOf = (group: LossTreeGroupView) => codePartOf(groupLabel(group))?.rest ?? groupLabel(group);

/** The row's name in the plain table text (owner P01: rows open their drill, no link look); the link is the keyboard path. */
const NAME_LINK_CLASS = 'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function GroupLabel({ group, to, reason }: { group: LossTreeGroupView; to: To | null; reason: string | null }) {
  const testProps = { 'data-testid': 'loss-group', 'data-key': group.key ?? '', 'data-amount': group.amount ?? '', 'data-cumulative': group.cumulativeShare ?? '' };
  if (!to) {
    // one value per cell (owner 13 Dec 2026): why the row opens nothing is its name's hover, not a second line
    return (
      <span title={reason ?? undefined} {...testProps}>
        {nameOf(group)}
        {reason && <span className="sr-only" data-testid="loss-group-no-link">{reason}</span>}
      </span>
    );
  }
  return <Link to={to} className={NAME_LINK_CLASS} title="Show the records behind this row" {...testProps}>{nameOf(group)}</Link>;
}

type Links = Pick<LossTableProps, 'rowLink' | 'noLinkReason'> & { codes: boolean };

/** The one unit every row and the total share, or undefined when they differ (then each amount keeps its unit). */
function sharedUnit(groups: readonly LossTreeGroupView[], total: LossTreeTotalView | undefined): string | null | undefined {
  const units = new Set([...groups.map((g) => g.unit), ...(total ? [total.unit] : [])]);
  return units.size === 1 ? [...units][0] : undefined;
}

interface AmountColumn {
  /** the heading as words, for its accessible name: "Amount (USD) · Economic impact (policy default)" */
  label: string;
  /** the unit or currency in the heading; undefined when the rows differ */
  unit: string | null | undefined;
  view?: string;
  /** the unit is in the heading, so cells show the figure only */
  bare: boolean;
}

/**
 * The Amount heading: the unit keeps its own case in the uppercase header ("t", not "T"). The valuation view is named
 * by the card (title or view select), so it is read out here but not shown again (owner 13 Dec 2026: one value per cell).
 */
function AmountHeader({ amount, metric }: { amount: AmountColumn; metric: LossTreeMetric }) {
  const unit = amount.unit === undefined ? null : (amount.unit ?? (metric === 'qty' ? 'unit unknown' : 'no currency'));
  return (
    <span>
      {unitHeading('Amount', unit).header}
      {amount.view && <span className="sr-only"> · {amount.view}</span>}
    </span>
  );
}

function columnsOf(metric: LossTreeMetric, groupTitle: string, format: NumberFormat, { amount, ...links }: Links & { amount: AmountColumn }): Array<DataTableColumn<LossTreeGroupView>> {
  const { digits } = format;
  const code: Array<DataTableColumn<LossTreeGroupView>> = links.codes
    ? [{ id: 'code', header: 'Code', nowrap: true, cell: (group) => codeOf(group) ?? '—' }]
    : [];
  return [
    ...code,
    {
      id: 'group',
      header: groupTitle,
      cell: (group) => {
        const to = links.rowLink?.(group) ?? null;
        return <GroupLabel group={group} to={to} reason={to ? null : (links.noLinkReason?.(group) ?? null)} />;
      },
    },
    {
      id: 'amount',
      header: <AmountHeader amount={amount} metric={metric} />,
      headerLabel: amount.label,
      align: 'right',
      nowrap: true,
      cell: (group) => (
        <>
          {amount.bare ? amountFigure(group, metric, digits) : amountText(group, metric, digits)}
          <ValueFlags status={group.status} />
        </>
      ),
    },
    { id: 'share', header: 'Share', align: 'right', nowrap: true, cell: (group) => shareText(group.share, digits) },
    { id: 'cumulative', header: 'Cumulative', align: 'right', nowrap: true, cell: (group) => shareText(group.cumulativeShare, digits) },
    { id: 'lines', header: 'Lines', align: 'right', cell: (group) => format.number(group.lines) },
  ];
}

/** The server total as the table's footer, aligned with the columns and on every page (owner D8, D11): no share printed. */
function TotalRow({ total, metric, format, bare, codes }: { total: LossTreeTotalView; metric: LossTreeMetric; format: NumberFormat; bare: boolean; codes: boolean }) {
  return (
    <tr data-testid="loss-total" data-amount={total.amount ?? ''} data-unit={total.unit ?? ''}>
      {codes && <td className="px-2 py-1.5" />}
      <td className="px-2 py-1.5">Total ({plural(total.groups, 'group', 'groups', format.number)})</td>
      <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">
        {bare ? amountFigure(total, metric, format.digits) : amountText(total, metric, format.digits)}
        <ValueFlags status={total.status} />
      </td>
      <td className="px-2 py-1.5" />
      <td className="px-2 py-1.5" />
      <td className="px-2 py-1.5 text-right tabular-nums">{format.number(total.lines)}</td>
    </tr>
  );
}

/**
 * Pareto table of server groups (20 per page): amount, share and the cumulative share; unvalued rows say why. The
 * unit or currency is in the Amount heading when every row shares it (with the valuation view in use), and the
 * server total is the footer (owner D8 item 4, D11). The group name stays at the start edge while the figures scroll
 * sideways on a narrow screen (UI review 3.1).
 */
export function LossTable({ groups, total, metric, groupTitle, testId, rowLink, noLinkReason, viewLabel }: LossTableProps) {
  const format = useNumberFormat();
  const navigate = useNavigate();
  const unit = sharedUnit(groups, total);
  const bare = unit !== undefined;
  const codes = groups.some((group) => codeOf(group) !== null);
  const amount = { label: bare ? amountHeading(unit, metric, viewLabel) : viewLabel ? `Amount · ${viewLabel}` : 'Amount', unit, view: viewLabel, bare };
  return (
    <div className="space-y-2" data-testid={testId}>
      <DataTable
        caption={`${groupTitle} losses`}
        columns={columnsOf(metric, groupTitle, format, { rowLink, noLinkReason, amount, codes })}
        rows={groups}
        getRowKey={(group) => `${group.key ?? '-'}|${group.unit ?? '-'}`}
        empty={{ text: 'No loss lines in this window.' }}
        onRowClick={
          rowLink
            ? (group) => {
                const to = rowLink(group);
                if (to) navigate(to);
              }
            : undefined
        }
        rowsHaveLink
        density="compact"
        stickyFirstColumn
        footer={total ? <TotalRow total={total} metric={metric} format={format} bare={bare} codes={codes} /> : undefined}
      />
    </div>
  );
}
