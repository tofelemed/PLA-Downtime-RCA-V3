import type { DemandStatusView } from '@/api/v2/types/valuation';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { InForceBadge } from '@/features/ux-kit/in-force-badge';
import { DEMAND_STATUS_LABELS, labelOf } from '@/features/ux-kit/labels';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import type { FinanceDates } from '../hooks/use-finance-dates';
import { DemandActions } from './demand-actions';

type Column = DataTableColumn<DemandStatusView>;

export interface DemandColumnsInput {
  dates: FinanceDates;
  productName: (id: string) => string;
  /** finance approvers only: otherwise the Actions column would stay empty (page 55 ruling 8, F11) */
  withActions: boolean;
  /** 640 px and wider: the table; narrower: one stacked column (ruling 18) */
  wide: boolean;
}

const productOf = (s: DemandStatusView, productName: DemandColumnsInput['productName']) => <span data-testid="demand-row">{productName(s.productId)}</span>;
const demandOf = (s: DemandStatusView) => labelOf(DEMAND_STATUS_LABELS, s.status);
const versionOf = (s: DemandStatusView) => (
  <span className="inline-flex flex-wrap items-center gap-1.5">
    <span className="whitespace-nowrap">Version {s.version}</span>
    <VersionStateBadge state={s.state} />
    {s.inForce === true && <InForceBadge />}
  </span>
);
const validOf = (s: DemandStatusView, dates: FinanceDates) => (
  <span className="whitespace-nowrap" title={dates.fullValidity(s.effectiveFrom, s.effectiveTo)}>
    {dates.listValidity(s.effectiveFrom, s.effectiveTo)}
  </span>
);

function wideColumns({ dates, productName, withActions }: DemandColumnsInput): Column[] {
  const columns: Column[] = [
    { id: 'product', header: 'Product', cell: (s) => productOf(s, productName) },
    { id: 'status', header: 'Demand', cell: demandOf },
    { id: 'version', header: 'Version', cell: versionOf },
    { id: 'valid', header: 'Valid', nowrap: true, cell: (s) => validOf(s, dates) },
    { id: 'evidence', header: 'Evidence', cell: (s) => s.evidence },
  ];
  return withActions ? [...columns, { id: 'actions', header: 'Actions', cell: (s) => <DemandActions status={s} /> }] : columns;
}

/** Ruling 18: product and demand; version; validity; evidence; actions. */
function stackedColumn({ dates, productName, withActions }: DemandColumnsInput): Column {
  return {
    id: 'product',
    header: 'Demand status',
    cell: (s) => (
      <StackedCell
        lines={[
          { parts: [productOf(s, productName), demandOf(s)], tone: 'strong' },
          { parts: [versionOf(s)] },
          { parts: [validOf(s, dates)], keepWhole: true },
          { parts: [s.evidence], tone: 'muted' },
        ]}
        action={withActions ? <DemandActions status={s} /> : undefined}
      />
    ),
  };
}

/** The demand statuses table's columns (page 55 rulings 8, 18). */
export function demandColumns(input: DemandColumnsInput): Column[] {
  return input.wide ? wideColumns(input) : [stackedColumn(input)];
}
