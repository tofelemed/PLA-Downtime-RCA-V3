import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { KIND_LABELS } from '../model/display';
import type { DecisionAction } from '../model/draft-lines';
import { FigureCell } from '../components/figure-cell';
import { DecisionSelect, InvestigateCell, ReasonCell, SourceCell, StateCell } from './loss-line-cells';
import type { LossLineRow } from './loss-line-rows';

export interface LossLinesTableProps {
  view: ReconciliationView;
  rows: LossLineRow[];
  readOnly: boolean;
  /** a candidate's decision chosen in its row */
  onDecision: (row: Extract<LossLineRow, { type: 'candidate' }>, action: DecisionAction | null) => void;
  /** the row's dialog: how a candidate was calculated, or a manual line with Remove */
  onOpen: (row: LossLineRow) => void;
}

function QuantityCell({ row, uom }: { row: LossLineRow; uom: string | null }) {
  const value = row.type === 'candidate' ? row.candidate.quantity : row.line.quantity;
  if (value === null) return <span className="text-muted-foreground">—</span>;
  return <FigureCell value={value} uom={row.uom} bare={row.uom === uom && uom !== null} />;
}

const kindOf = (row: LossLineRow) => {
  const kind = row.type === 'candidate' ? row.candidate.kind : row.line.kind;
  return KIND_LABELS[kind] ?? kind;
};

function columnsOf(props: LossLinesTableProps, uom: string | null): DataTableColumn<LossLineRow>[] {
  const { view, readOnly, onDecision } = props;
  const columns: DataTableColumn<LossLineRow>[] = [
    { id: 'kind', header: 'Kind', cell: kindOf, nowrap: true },
    { id: 'quantity', header: uom ? `Quantity (${uom})` : 'Quantity', align: 'right', cell: (row) => <QuantityCell row={row} uom={uom} /> },
    { id: 'reason', header: 'Reason', cell: (row) => <ReasonCell row={row} /> },
    { id: 'source', header: 'Source', cell: (row) => <SourceCell row={row} />, nowrap: true },
    { id: 'state', header: 'State', cell: (row) => <StateCell row={row} lifecycle={view.revision.lifecycle} />, nowrap: true },
  ];
  if (!readOnly) {
    columns.push({ id: 'decision', header: 'Decision', cell: (row) => (row.type === 'candidate' ? <DecisionSelect decision={row.decision} onChange={(action) => onDecision(row, action)} /> : null) });
  }
  columns.push({ id: 'investigate', header: <span className="sr-only">Investigation</span>, headerLabel: 'Investigation', cell: (row) => <InvestigateCell row={row} />, nowrap: true });
  return columns;
}

/**
 * The period's loss lines as one table (owner P02 D13): one row per line — kind, quantity, reason by name, source,
 * state, the inline decision and the investigation. A whole row opens its dialog. Figures are the server's.
 */
export function LossLinesTable(props: LossLinesTableProps) {
  const { view, rows, onOpen } = props;
  const uom = view.slices[0]?.uom ?? null;
  return (
    <div data-testid="candidates">
      <DataTable
        caption="Loss lines"
        columns={columnsOf(props, uom)}
        rows={rows}
        getRowKey={(row) => row.key}
        pager="none"
        stickyHeader={false}
        onRowClick={onOpen}
        rowLabel={(row) => `Open the ${kindOf(row).toLowerCase()} line`}
        empty={{ text: 'No loss lines in this run (no planning rate over the scheduled time, or no loss events).' }}
      />
    </div>
  );
}
