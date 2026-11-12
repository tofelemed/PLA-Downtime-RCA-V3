import { Link } from 'react-router-dom';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import type { StatementRow } from '@/features/plan-dashboard/model/loss-accounting-statement';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { cn } from '@/lib/utils';
import { KpiTile, type KpiDrill } from '../dashboard/kpi-tile';
import { barShare, ledgerRows, lossKindRows, totalTiles, type LedgerRow } from '../model/statement-total';

/** Where a figure of the Total leads (owner rule: every KPI drills down), by statement key. */
export type TotalDrills = Partial<Record<keyof LossStatementView, KpiDrill>>;

interface FigureProps {
  value: string | null;
  uom: string | null;
  negative?: boolean;
}

function Figure({ value, uom, negative }: FigureProps) {
  const numbers = useNumberFormat();
  if (value === null) return <span className="text-muted-foreground">—</span>;
  const sign = negative && Number(value) !== 0 ? '−' : '';
  return (
    <span className="whitespace-nowrap tabular-nums">
      {sign}
      {numbers.decimal(value, QUANTITY_DIGITS)}
      {uom && <span className="ms-1 text-sm font-medium text-muted-foreground">{uom}</span>}
    </span>
  );
}

function RowName({ row, drill }: { row: StatementRow; drill?: KpiDrill }) {
  if (!drill) return <span>{row.label}</span>;
  return (
    <Link to={drill.to} className="text-primary hover:underline" title={drill.label}>
      {row.label}
    </Link>
  );
}

/** A half's heading with the unit once (owner D11: the unit once per half; tiles keep their own). */
function HalfHeading({ text, uom }: { text: string; uom: string | null }) {
  // the unit keeps its own case ("t", not "T") inside the uppercase heading
  return (
    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      {uom ? `${text} · ` : text}
      {uom && <span className="normal-case">{uom}</span>}
    </h3>
  );
}

function LossKindBars({ statement, drills }: { statement: LossStatementView; drills: TotalDrills }) {
  return (
    <div data-testid="statement-total-kinds">
      <HalfHeading text="Losses by kind" uom={statement.uom} />
      {lossKindRows(statement).map((row) => {
        const share = barShare(row.value, statement.grossAttributed);
        return (
          <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-1.5 text-sm sm:grid-cols-[13.75rem_minmax(0,1fr)_7rem]" data-testid="statement-total-kind" data-key={row.key} data-value={row.value ?? ''}>
            <RowName row={row} drill={drills[row.key]} />
            <span className="col-span-2 row-start-2 h-2 overflow-hidden rounded bg-surface-raised sm:col-span-1 sm:row-start-auto" aria-hidden="true">
              {share !== null && <span className="block h-full rounded bg-chart-danger" style={{ width: `${share * 100}%` }} />}
            </span>
            <span className="text-right">
              <Figure value={row.value} uom={null} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** One line of gross − recovery = net: the sign in the operator column, the figure unsigned (UI review 2.8, still one minus). */
function LedgerLine({ row, drill }: { row: LedgerRow; drill?: KpiDrill }) {
  return (
    <tr className={cn(row.total && 'border-t border-border-strong font-semibold')} data-testid="statement-total-ledger" data-key={row.key} data-value={row.value ?? ''}>
      <td className="w-5 py-1.5 text-muted-foreground" aria-hidden="true">{row.op}</td>
      <td className="py-1.5"><RowName row={row} drill={drill} /></td>
      <td className="py-1.5 text-right"><Figure value={row.value} uom={null} /></td>
    </tr>
  );
}

function AccountedLedger({ statement, drills }: { statement: LossStatementView; drills: TotalDrills }) {
  return (
    <div>
      <HalfHeading text="How it is accounted" uom={statement.uom} />
      <table className="w-full text-sm" aria-label="How it is accounted">
        <tbody>
          {ledgerRows(statement).map((row) => (
            <LedgerLine key={row.key} row={row} drill={drills[row.key]} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface StatementTotalProps {
  statement: LossStatementView;
  drills?: TotalDrills;
}

/**
 * The statement's Total (owner D8, Option A): Planned, Actual good, Production shortfall and Unaccounted loss as
 * tiles, then the losses by kind as bars beside gross attributed − recovery = net accounted. Every figure is the
 * server's and shown once; the bars are drawn from those figures. The meanings are in the card's help (D10).
 */
export function StatementTotal({ statement, drills = {} }: StatementTotalProps) {
  return (
    <div className="space-y-4" data-testid="statement-total-body">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {totalTiles(statement).map((tile) => (
          <KpiTile key={tile.key} spec={{ title: tile.label, highlight: tile.highlight }} value={<Figure value={tile.value} uom={statement.uom} />} testId={`statement-total-${tile.key}`} drill={drills[tile.key]} />
        ))}
      </div>
      <div className="grid gap-6 border-t pt-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <LossKindBars statement={statement} drills={drills} />
        <AccountedLedger statement={statement} drills={drills} />
      </div>
    </div>
  );
}
