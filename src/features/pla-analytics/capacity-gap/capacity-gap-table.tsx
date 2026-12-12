import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { CapacityGapRowView } from '@/api/v2/types/capacity-gap';
import type { RateKind } from '@/api/v2/types/profiles';
import { DataTable, SplitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { RateCell, RatioCell, StepCell } from './capacity-gap-cells';
import { CHAIN_KINDS, kindLabel, productLabel, RATIO_HEADINGS, REFERENCE_KINDS, STEP_HEADINGS, type RatioHeading, type StepHeading } from './capacity-gap-model';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

type Column = DataTableColumn<CapacityGapRowView>;

export interface CapacityGapTableProps {
  rows: readonly CapacityGapRowView[];
  /** the unit as a heading over its rows, only while the scope can hold several units (ruling 10, UI review 8.2) */
  showUnit: boolean;
  /** kinds no row has: their columns and the steps and ratios that need them are left out (UI review 8.1) */
  unset: readonly RateKind[];
  /** the product's profile, for roles that open Profiles & rates (ruling 11) */
  profileTo?: (row: CapacityGapRowView) => string;
}

const kindColumn = (kind: RateKind): Column => ({
  id: kind,
  header: kindLabel(kind),
  align: 'right',
  nowrap: true,
  cell: (row) => (
    <span data-testid={`capacity-${kind}`}>
      <RateCell view={row.rates[kind]} />
    </span>
  ),
});

const stepColumn = ({ index, upper, lower, lines, whole, label }: StepHeading): Column => ({
  id: `gap-${upper}-${lower}`,
  header: <SplitHeading lines={lines} whole={whole} />,
  headerLabel: label,
  align: 'right',
  cell: (row) => (
    <span data-testid={`capacity-gap-${index}`}>
      <StepCell row={row} step={row.gaps.find((step) => step.upper === upper && step.lower === lower)} />
    </span>
  ),
});

const ratioColumn = ({ numerator, denominator, lines, label }: RatioHeading): Column => ({
  id: `ratio-${numerator}-${denominator}`,
  header: <SplitHeading lines={lines} />,
  headerLabel: label,
  align: 'right',
  cell: (row) => (
    <span data-testid={`capacity-ratio-${numerator}`}>
      <RatioCell view={row.ratios.find((ratio) => ratio.numerator === numerator && ratio.denominator === denominator)} />
    </span>
  ),
});

const productColumn = (profileTo: CapacityGapTableProps['profileTo']): Column => ({
  id: 'product',
  header: 'Product',
  // a minimum width keeps a product name to two lines beside the twelve figure columns
  cell: (row) => (
    <span className="inline-block min-w-[11rem]">
      {profileTo ? (
        <Link to={profileTo(row)} className={cn(LINK_CLASS, 'font-medium')}>
          {productLabel(row)}
        </Link>
      ) : (
        productLabel(row)
      )}
    </span>
  ),
});

/** Today's column order: each chain kind and the step after it, the two ratios, then the references — less the kinds no row has. */
function columnsOf({ profileTo, unset }: Pick<CapacityGapTableProps, 'profileTo' | 'unset'>): Column[] {
  const shown = (...kinds: RateKind[]) => kinds.every((kind) => !unset.includes(kind));
  const chain = CHAIN_KINDS.flatMap((kind, index) => {
    const step = STEP_HEADINGS[index];
    return [...(shown(kind) ? [kindColumn(kind)] : []), ...(step && shown(step.upper, step.lower) ? [stepColumn(step)] : [])];
  });
  return [
    productColumn(profileTo),
    ...chain,
    ...RATIO_HEADINGS.filter((ratio) => shown(ratio.numerator, ratio.denominator)).map(ratioColumn),
    ...REFERENCE_KINDS.filter((kind) => shown(kind)).map(kindColumn),
  ];
}

/**
 * One row per approved profile: the rate kinds in chain order, the server's step after each, then the ratios. With
 * several units each unit heads its rows (the server orders them by unit) and the product stays at the start edge
 * while the figures scroll (UI review 8.2).
 */
export function CapacityGapTable({ rows, showUnit, profileTo, unset }: CapacityGapTableProps) {
  const columns = useMemo(() => columnsOf({ profileTo, unset }), [profileTo, unset]);
  return (
    <DataTable
      caption="Capacity gap by unit and product"
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.profileId}
      groupOf={showUnit ? (row) => row.unitName : undefined}
      pager="client"
      density="compact"
      scrollable
      stickyFirstColumn
    />
  );
}
