import type { ReconciliationTrendBucketView, TrendGroup } from '@/api/v2/types/pla-analytics';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { formatDecimal, formatNumber } from '@/features/ux-kit/format/decimal';
import { formatRatioPercent } from '@/features/plan-dashboard/model/display';
import { type DigitSystem, useCalendarPreference } from '@/lib/dates';
import { StatusIcon } from '@/lib/icons';
import { TREND_LABELS } from '../model/display';

type Bucket = ReconciliationTrendBucketView;

const AMOUNTS = [
  { key: 'unaccounted', label: 'Unaccounted' },
  { key: 'overAccounted', label: 'Over-accounted' },
  { key: 'overproduction', label: 'Overproduction' },
] as const;

/** "Unaccounted (t)": the table's one unit of measure in the heading, in its own case inside the uppercase header (ruling 10). */
function AmountHeading({ label, uom }: { label: string; uom: string | null }) {
  return (
    <>
      {label} <span className="normal-case">({uom ?? 'unit unknown'})</span>
    </>
  );
}

/**
 * Unaccounted loss against the gap (SME R7). Above the policy's improvement target: the danger tone, the warning glyph
 * and the words "above target", the target in the cell's text for screen readers and in its tooltip (ruling 12, G05).
 */
function UnexplainedShare({ bucket, digits }: { bucket: Bucket; digits: DigitSystem }) {
  const share = formatRatioPercent(bucket.unexplainedOfShortfall, digits);
  const target = bucket.unexplainedTarget === null ? null : `target < ${formatRatioPercent(bucket.unexplainedTarget, digits)}`;
  const above = bucket.unexplainedAboveTarget === true;
  if (!above) {
    return <span data-testid="unexplained-share" data-above-target="false" title={target ? `Unaccounted / gap (${target})` : undefined}>{share}</span>;
  }
  return (
    <span data-testid="unexplained-share" data-above-target="true" className="inline-flex items-start gap-1 font-semibold text-status-danger-fg" title={target ? `Above the improvement target (${target})` : undefined}>
      <StatusIcon.warning aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        {share} above target{target && <span className="sr-only"> ({target})</span>}
      </span>
    </span>
  );
}

interface ColumnsInput {
  grain: TrendGroup;
  uom: string | null;
  labelOf: (key: string) => string;
  digits: DigitSystem;
}

function columnsOf({ grain, uom, labelOf, digits }: ColumnsInput): Array<DataTableColumn<Bucket>> {
  return [
    {
      id: 'bucket',
      header: TREND_LABELS[grain],
      nowrap: true,
      cell: (b) => (
        <span data-testid="residual-bucket" data-key={b.key} data-unaccounted={b.unaccounted ?? ''}>
          {labelOf(b.key)}
        </span>
      ),
    },
    // the long figure headings may wrap to two lines at 1000 px; the cells stay on one line (UI review 4.2)
    ...AMOUNTS.map<DataTableColumn<Bucket>>((a) => ({ id: a.key, header: <AmountHeading label={a.label} uom={uom} />, align: 'right', nowrap: true, wrapHeader: true, cell: (b) => formatDecimal(b[a.key], 2, digits) })),
    { id: 'unexplainedOfShortfall', header: 'Unaccounted / gap', align: 'right', nowrap: true, wrapHeader: true, cell: (b) => <UnexplainedShare bucket={b} digits={digits} /> },
    { id: 'unexplainedOfPlan', header: 'Unaccounted / plan', align: 'right', nowrap: true, wrapHeader: true, cell: (b) => formatRatioPercent(b.unexplainedOfPlan, digits) },
    { id: 'periods', header: 'Periods', align: 'right', cell: (b) => formatNumber(b.periods, 0, digits) },
  ];
}

export interface ResidualTrendTableProps {
  /** the buckets of one unit of measure */
  buckets: readonly Bucket[];
  uom: string | null;
  grain: TrendGroup;
  labelOf: (key: string) => string;
}

/**
 * The unaccounted trend's values for one unit of measure (page 4 rulings 10–13): the grain first ("Day"), the unit once
 * in the amount headings, the seven GLOSSARY columns, the ratio above target flagged in tone, glyph and words.
 */
export function ResidualTrendTable({ buckets, uom, grain, labelOf }: ResidualTrendTableProps) {
  const { digits } = useCalendarPreference();
  return (
    <DataTable
      caption={`Unaccounted trend in ${uom ?? 'unknown unit'}`}
      columns={columnsOf({ grain, uom, labelOf, digits })}
      rows={buckets}
      getRowKey={(b) => `${b.key}|${b.uom ?? ''}`}
      density="compact"
    />
  );
}
