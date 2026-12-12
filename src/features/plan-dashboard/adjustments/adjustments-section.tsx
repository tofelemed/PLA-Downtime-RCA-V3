import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import type { PeriodAdjustmentView, PeriodDetailView } from '@/api/v2/types/periods';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, sharedValueOf, unitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ADJUSTMENT_STATE_TONES, labelOf, useProductNames, useUserNames, type NameResolver } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { ActionIcon } from '@/lib/icons';
import { ADJUSTMENT_BASIS_LABELS, ADJUSTMENT_KIND_LABELS, ADJUSTMENT_STATE_LABELS } from '../model/actuals-labels';
import { adjustmentsHelp } from '../model/period-card-help';
import { productColumnOf } from '../model/period-rows';
import { FigureCell } from '../components/figure-cell';
import { periodPath } from '../model/period-navigation';
import { AdjustmentActions } from './adjustment-actions';

export interface AdjustmentsSectionProps {
  /** null at `/periods/:periodId` (a period without a plan) */
  planId: string | null;
  periodId: string;
}

interface Names {
  products: NameResolver;
  users: NameResolver;
  productOf: (sliceId: string) => string | null;
}

interface ColumnOptions {
  canDecide: boolean;
  /** the rows name more than one product (page 10 ruling 20, X6) */
  withProduct: boolean;
  /** the unit every row shares, said once in the heading (X8, X17); null when the rows differ */
  uom: string | null;
}

function StateBadge({ state }: { state: string }) {
  const tone = toneOf(ADJUSTMENT_STATE_TONES, state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {labelOf(ADJUSTMENT_STATE_LABELS, state)}
    </StatusBadge>
  );
}

function columnsOf(names: Names, { canDecide, withProduct, uom }: ColumnOptions): DataTableColumn<PeriodAdjustmentView>[] {
  const columns: DataTableColumn<PeriodAdjustmentView>[] = [
    ...(withProduct ? [{ id: 'product', header: 'Product', cell: (a: PeriodAdjustmentView) => names.products.nameOf(names.productOf(a.sliceId)) }] : []),
    // the row marker sits in the first column that every table has (the Product column may be left out)
    { id: 'kind', header: 'Corrects', cell: (a) => <span data-testid="adjustment-row" data-state={a.state}>{labelOf(ADJUSTMENT_KIND_LABELS, a.kind)}</span> },
    { id: 'quantity', ...unitHeading('Change', uom), align: 'right', nowrap: true, cell: (a) => <FigureCell value={a.quantity} uom={a.uom} bare={uom !== null} /> },
    { id: 'basis', header: 'Basis', cell: (a) => labelOf(ADJUSTMENT_BASIS_LABELS, a.basis) },
    { id: 'reason', header: 'Reason', cell: (a) => a.reason },
    { id: 'evidence', header: 'Evidence', cell: (a) => a.evidenceRef },
    { id: 'author', header: 'Proposed by', cell: (a) => names.users.nameOf(a.authorId) },
    { id: 'state', header: 'State', cell: (a) => <StateBadge state={a.state} /> },
  ];
  if (!canDecide) return columns;
  return [...columns, { id: 'actions', header: 'Decision', cell: (a) => (a.state === 'proposed' ? <AdjustmentActions adjustment={a} /> : '—') }];
}

/** One plain line when the period has none (UI review 10.12), as "No manual lines." */
const EMPTY = 'No adjustments for this period.';

const productOfSlice = (detail: PeriodDetailView | undefined) => (sliceId: string) => detail?.slices.find((s) => s.id === sliceId)?.productId ?? null;

/** "Propose adjustment" for period writers; it keeps the address and the navigation state the period was opened with. */
function ProposeLink({ planId, periodId }: AdjustmentsSectionProps) {
  const { search, state } = useLocation();
  const { canWritePeriods } = useCapabilities();
  if (!canWritePeriods) return null;
  return (
    <Button asChild size="sm" variant="outline" data-testid="adjustment-propose">
      <Link to={`${periodPath(planId, periodId)}/adjustments/new${search}`} state={state}>
        <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
        Propose adjustment
      </Link>
    </Button>
  );
}

/** The period's adjustments with what the table needs: the product of each row, the Product column rule, the shared unit. */
function useAdjustmentRows(periodId: string) {
  const period = useProductionPeriod(periodId);
  const products = useProductNames();
  const detail = period.data?.data;
  const rows = detail?.adjustments ?? [];
  const productOf = productOfSlice(detail);
  const product = productColumnOf(rows.map((a) => productOf(a.sliceId)), detail?.slices.map((s) => s.productId) ?? [], products.nameOf);
  return { period, rows, products, productOf, product, uom: sharedValueOf(rows, (a) => a.uom) ?? null };
}

/**
 * Governed corrections of the period's actuals (weighbridge recount, lab result): engineers propose them
 * with a reason and evidence, a manager approver who is not the author approves (the period is then
 * recalculated) or rejects them with a reason. What it means is in the card's help (page 10 ruling 20).
 */
export function AdjustmentsSection({ planId, periodId }: AdjustmentsSectionProps) {
  const { canApproveAdjustments } = useCapabilities();
  const users = useUserNames();
  const { period, rows, products, productOf, product, uom } = useAdjustmentRows(periodId);
  const title = product.title ? `Actuals adjustments · ${product.title}` : 'Actuals adjustments';
  return (
    <Section framed title={title} headingLevel={3} actions={<ProposeLink planId={planId} periodId={periodId} />} help={adjustmentsHelp()}>
      <div data-testid="adjustments">
        {period.isSuccess && rows.length === 0 ? <p className="text-sm text-muted-foreground">{EMPTY}</p> : <DataTable
          caption="Actuals adjustments"
          columns={columnsOf({ products, users, productOf }, { canDecide: canApproveAdjustments, withProduct: product.column, uom })}
          rows={rows}
          getRowKey={(a) => a.id}
          getRowAnchor={(a) => `adjustment-${a.id}`}
          status={{ isLoading: period.isLoading, isError: period.isError, error: period.error }}
          empty={{ text: EMPTY }}
          density="compact"
          stickyFirstColumn
        />}
      </div>
    </Section>
  );
}
