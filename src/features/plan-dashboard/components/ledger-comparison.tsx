import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { LedgerKind, LedgerTotalsView, PeriodAccountingView } from '@/api/v2/types/period-overview';
import { Quantity } from '@/features/ux-kit/quantity';
import { isDataFlag } from '../model/candidate-derivation';
import { flagLabel } from '../model/display';
import { DECLARED_NOT_AVAILABLE } from '@/features/pla-analytics/model/declared-access';
import { HEAD_BAND } from '@/features/ux-kit/data-table';

export interface LedgerComparisonProps {
  accounting: AnalyticsResponse<PeriodAccountingView> | null;
  ledger: LedgerKind;
  /** declared mode: no capacity ledger is computed */
  declared?: boolean;
  /** the "Before decisions" view of the Accounting result card (owner P02 D7): the tables without the disclosure */
  bare?: boolean;
}

const ROWS: Array<[keyof LedgerTotalsView, string]> = [
  ['target', 'Plan target'],
  ['capacity', 'Capacity (sustained rate)'],
  ['exclusion', 'Schedule exclusion'],
  ['availability', 'Availability'],
  ['performance', 'Performance'],
  ['quality', 'Quality'],
  ['gain', 'Gain'],
  ['attributed', 'Attributed'],
  ['residual', 'Unaccounted'],
  ['good', 'Good (actual)'],
  ['overproduction', 'Overproduction'],
  ['overAccounted', 'Over-accounted'],
];

/** Flags as words; value-carrying flags (`stops_cross_check:<qty>:<uom>`) are data, shown elsewhere. */
function statusOf(flags: readonly string[] | undefined): string {
  const labels = flags?.filter((f) => !isDataFlag(f)).map(flagLabel) ?? [];
  return [...new Set(labels)].join(', ') || '—';
}

interface LedgerTableProps {
  totals: readonly LedgerTotalsView[];
  sliceId: string;
  ledger: LedgerKind;
  declared: boolean;
  /** the capacity column on a declared period: its "not available" text (the disclosure), or no column (the card view) */
  capacityNote: boolean;
}

/** One product part's run totals: the plan ledger and, on a computed period, the capacity ledger. */
function LedgerTable({ totals, sliceId, ledger, declared, capacityNote }: LedgerTableProps) {
  const plan = totals.find((t) => t.sliceId === sliceId && t.ledger === 'plan');
  const capacity = totals.find((t) => t.sliceId === sliceId && t.ledger === 'capacity');
  const capacityColumn = !declared || capacityNote;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" aria-label="Ledger totals">
        <thead className={HEAD_BAND}>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="font-normal">Figure</th>
            <th className={ledger === 'plan' ? 'font-semibold text-foreground' : 'font-normal'}>Plan ledger</th>
            {capacityColumn && <th className={ledger === 'capacity' ? 'font-semibold text-foreground' : 'font-normal'}>Capacity ledger</th>}
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([key, label]) => (
            <tr key={key} className="border-t">
              <td>{label}</td>
              <td>{plan ? <Quantity value={plan[key] as string | null} uom={plan.uom} /> : '—'}</td>
              {!declared && <td>{capacity ? <Quantity value={capacity[key] as string | null} uom={capacity.uom} /> : '—'}</td>}
              {declared && capacityNote && key === ROWS[0][0] && <td rowSpan={ROWS.length + 1} className="align-top text-xs text-muted-foreground" data-testid="capacity-not-available">{DECLARED_NOT_AVAILABLE}</td>}
            </tr>
          ))}
          <tr className="border-t text-xs text-muted-foreground">
            <td>Status</td>
            <td>{statusOf(plan?.flags)}</td>
            {!declared && <td>{statusOf(capacity?.flags)}</td>}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/**
 * Both ledgers of the run side by side per slice (D04: both always computed, the plan ledger is the
 * default view); figures as stored by the calculation run — the reconciliation decisions change the plan
 * ledger figures above, never these run totals. A closed disclosure, or (`bare`) the Accounting result card's "Before
 * decisions" view, where a declared period shows no capacity column (owner P02 D7).
 */
export function LedgerComparison({ accounting, ledger, declared = false, bare = false }: LedgerComparisonProps) {
  const totals = accounting?.data.totals ?? [];
  const slices = [...new Set(totals.map((t) => t.sliceId))];
  if (!slices.length) return bare ? <p className="text-sm text-muted-foreground" data-testid="ledger-comparison-empty">No calculation yet: recompute the period.</p> : null;
  const tables = slices.map((sliceId) => <LedgerTable key={sliceId} totals={totals} sliceId={sliceId} ledger={ledger} declared={declared} capacityNote={!bare} />);
  if (bare) return <div className="space-y-2" data-testid="ledger-comparison">{tables}</div>;
  return (
    <details className="space-y-2" data-testid="ledger-comparison">
      <summary className="cursor-pointer text-sm font-medium">Raw calculation (before loss-line decisions)</summary>
      {tables}
    </details>
  );
}
