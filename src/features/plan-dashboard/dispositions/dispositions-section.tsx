import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useLotDispositions } from '@/api/v2/queries/lot-dispositions';
import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import type { LotDispositionView } from '@/api/v2/types/periods';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, sharedValueOf, unitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DISPOSITION_CLASS_LABELS, DISPOSITION_STATE_LABELS } from '@/features/ux-kit/disposition-labels';
import { DISPOSITION_STATE_TONES, labelOf, useProductNames, useUserNames, type NameResolver } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { useCalendarPreference, type CalendarPreference } from '@/lib/dates';
import { canCorrect, SUPERSEDES_PARAM } from '../model/disposition-form';
import { producedText, productColumnOf } from '../model/period-rows';
import { FigureCell } from '../components/figure-cell';
import { periodPath } from '../model/period-navigation';
import { DispositionActions } from './disposition-actions';
import { FocusedListNotice } from '@/features/ux-kit/focused-list-notice';
import { useAnchorFocus } from '@/features/ux-kit/use-anchor-focus';
import { pageListState, useSeekAnchor } from '@/features/ux-kit/use-seek-anchor';

function correctionPath(path: string, search: string, id: string): string {
  const params = new URLSearchParams(search);
  params.set(SUPERSEDES_PARAM, id);
  return `${path}?${params.toString()}`;
}

/** One short line when the period has none (owner P02). */
const EMPTY = 'No dispositions';

export interface DispositionsSectionProps {
  /** null at `/periods/:periodId` (a period without a plan) */
  planId: string | null;
  periodId: string;
  timezone: string;
}

interface ColumnOptions {
  timezone: string;
  pref: CalendarPreference;
  canDecide: boolean;
  /** the rows name more than one product (page 10 ruling 20, X6) */
  withProduct: boolean;
  /** the unit every row shares, said once in the heading (X8, X17); null when the rows differ */
  uom: string | null;
  /** the "Record disposition" link of a correction of row `id`, or null when the user records none */
  correctLink: ((id: string) => string) | null;
  rows: readonly LotDispositionView[];
}

function ActionCell({ row, options }: { row: LotDispositionView; options: ColumnOptions }) {
  const { state } = useLocation();
  if (row.state === 'proposed' && options.canDecide) return <DispositionActions disposition={row} />;
  if (options.correctLink && canCorrect(row, options.rows)) {
    return (
      <Button asChild size="sm" variant="secondary">
        <Link to={options.correctLink(row.id)} state={state} data-testid="disposition-correct">
          Correct…
        </Link>
      </Button>
    );
  }
  return <>—</>;
}

function StateBadge({ state }: { state: string }) {
  const tone = toneOf(DISPOSITION_STATE_TONES, state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {labelOf(DISPOSITION_STATE_LABELS, state)}
    </StatusBadge>
  );
}

function columnsOf(names: { products: NameResolver; users: NameResolver }, options: ColumnOptions): DataTableColumn<LotDispositionView>[] {
  const dateOpts = { timeZone: options.timezone, ...options.pref };
  const columns: DataTableColumn<LotDispositionView>[] = [
    { id: 'lot', header: 'Lot', cell: (d) => <span data-testid="disposition-row" data-state={d.state} data-class={d.dispositionClass}>{d.lotCode}</span> },
    ...(options.withProduct ? [{ id: 'product', header: 'Product', cell: (d: LotDispositionView) => names.products.nameOf(d.productId) }] : []),
    { id: 'class', header: 'Disposition', cell: (d) => labelOf(DISPOSITION_CLASS_LABELS, d.dispositionClass) },
    { id: 'quantity', ...unitHeading('Quantity', options.uom), align: 'right', nowrap: true, cell: (d) => <FigureCell value={d.quantity} uom={d.uom} bare={options.uom !== null} /> },
    { id: 'produced', header: 'Produced', nowrap: true, cell: (d) => <time dateTime={d.productionStart}>{producedText(d.productionStart, d.productionEnd, dateOpts)}</time> },
    { id: 'evidence', header: 'Evidence', cell: (d) => d.evidenceRef ?? '—' },
    { id: 'author', header: 'Recorded by', cell: (d) => names.users.nameOf(d.authorId) },
    { id: 'state', header: 'State', cell: (d) => <StateBadge state={d.state} /> },
  ];
  if (!options.canDecide && !options.correctLink) return columns;
  return [...columns, { id: 'actions', header: 'Action', cell: (d) => <ActionCell row={d} options={options} /> }];
}

/** "Record disposition" (small primary, owner P02) for disposition writers; it keeps the navigation state the period was opened with (page 12 ruling 14). */
function RecordLink({ to }: { to: string }) {
  const { state } = useLocation();
  const { canWriteDispositions } = useCapabilities();
  if (!canWriteDispositions) return null;
  return (
    <Button asChild size="sm" data-testid="disposition-record">
      <Link to={to} state={state}>
        Record disposition
      </Link>
    </Button>
  );
}

/** The lots of the period (a deep-linked one seeks its page) with the Product column rule and the names the table needs. */
function useDispositionRows(periodId: string) {
  const detail = useProductionPeriod(periodId).data?.data;
  const anchor = useAnchorFocus('disposition-');
  const list = useLotDispositions(detail ? { unitId: detail.unitId, from: detail.utcStart, to: detail.utcEnd, focus: anchor.focus } : null);
  const names = { products: useProductNames(), users: useUserNames() };
  const rows = list.data?.items ?? [];
  useSeekAnchor(anchor, pageListState(list));
  const product = productColumnOf(rows.map((d) => d.productId), detail?.slices.map((s) => s.productId) ?? [], names.products.nameOf);
  return { anchor, list, rows, product, names };
}

/**
 * SME E3: what became of the product made in this period — intentional wide-spec, downgrade, transition
 * off-grade, scrap, rework — and reprocessed material recovered in it. Approved rows classify the period
 * actuals (first-pass good never includes recovered material); rejected and corrected rows stay listed. States are
 * badges, the Product column only when the rows name several (page 10 ruling 20); one value per cell, the row's
 * decision or correction as small buttons (owner P02).
 */
export function DispositionsSection({ planId, periodId, timezone }: DispositionsSectionProps) {
  const { search } = useLocation();
  const { canWriteDispositions, canApproveDispositions } = useCapabilities();
  const { anchor, list, rows, product, names } = useDispositionRows(periodId);
  const pref = useCalendarPreference();
  const newPath = `${periodPath(planId, periodId)}/dispositions/new`;
  const correctLink = canWriteDispositions ? (id: string) => correctionPath(newPath, search, id) : null;
  const title = product.title ? `Product dispositions · ${product.title}` : 'Product dispositions';
  return (
    <Section framed title={title} headingLevel={3} actions={<RecordLink to={`${newPath}${search}`} />}>
      <div data-testid="dispositions">
        <FocusedListNotice anchor={anchor} what="dispositions" />
        {list.isSuccess && rows.length === 0 ? <p className="text-[13px] text-muted-foreground">{EMPTY}</p> : <DataTable
          caption="Product dispositions"
          columns={columnsOf(names, { timezone, pref, canDecide: canApproveDispositions, withProduct: product.column, uom: sharedValueOf(rows, (d) => d.uom) ?? null, correctLink, rows })}
          rows={rows}
          getRowKey={(d) => d.id}
          getRowAnchor={(d) => `disposition-${d.id}`}
          status={{ isLoading: list.isLoading, isError: list.isError, error: list.error }}
          empty={{ text: EMPTY }}
          density="compact"
          stickyFirstColumn
        />}
      </div>
    </Section>
  );
}
