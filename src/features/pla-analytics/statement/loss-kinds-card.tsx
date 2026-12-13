import { Link, useNavigate, type To } from 'react-router-dom';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import type { StatementRow } from '@/features/plan-dashboard/model/loss-accounting-statement';
import { rowActivationProps } from '@/features/ux-kit/data-table/data-table-cells';
import { cn } from '@/lib/utils';
import { ReportCard } from '../components/report-card';
import { barShare, lossKindRows } from '../model/statement-total';
import { StatementFigure } from './statement-figure';

interface KindRowProps {
  row: StatementRow;
  gross: string | null;
  to: To | undefined;
}

/** One loss kind: its name (the link to its records, when it has a list), its bar against the gross, its figure. */
function KindRow({ row, gross, to }: KindRowProps) {
  const navigate = useNavigate();
  const share = barShare(row.value, gross);
  const activation = rowActivationProps(to ? () => navigate(to) : undefined, true);
  return (
    <tr {...activation} className={cn('border-b last:border-b-0', to && 'hover:bg-surface-hover', activation.className)} data-testid="statement-kind" data-key={row.key} data-value={row.value ?? ''}>
      <th scope="row" className="whitespace-nowrap py-1.5 pe-3 text-left font-normal">
        {to ? (
          <Link to={to} className="text-foreground no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {row.label}
          </Link>
        ) : (
          row.label
        )}
      </th>
      <td className="w-full py-1.5 pe-3" aria-hidden="true">
        <span className="block h-2 overflow-hidden rounded bg-surface-raised">{share !== null && <span className="block h-full rounded bg-chart-danger" style={{ width: `${share * 100}%` }} />}</span>
      </td>
      <td className="py-1.5 text-right">
        <StatementFigure value={row.value} />
      </td>
    </tr>
  );
}

export interface LossKindsCardProps {
  statement: LossStatementView | null;
  drills: Partial<Record<keyof LossStatementView, To>>;
}

/**
 * "Losses by kind" beside the statement (owner 13 Dec 2026): the gross attributed loss split by kind, each bar drawn
 * from the figures as sent against the gross (drawing only, no share is printed), each kind opening its records.
 */
export function LossKindsCard({ statement, drills }: LossKindsCardProps) {
  const title = statement?.uom ? `Losses by kind · ${statement.uom}` : 'Losses by kind';
  return (
    <ReportCard title={title} testId="statement-kinds">
      {statement ? (
        <table className="w-full text-[13px]" aria-label="Losses by kind">
          <tbody>
            {lossKindRows(statement).map((row) => (
              <KindRow key={row.key} row={row} gross={statement.grossAttributed} to={drills[row.key]} />
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-[13px] text-muted-foreground">No losses to show.</p>
      )}
    </ReportCard>
  );
}
