import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { CapacityGapRowView } from '@/api/v2/types/capacity-gap';
import type { RateKind } from '@/api/v2/types/profiles';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { RateCell, RatioCell, StepCell } from './capacity-gap-cells';
import { kindLabel, productLabel, RATIO_HEADINGS, REFERENCE_KINDS, STEP_HEADINGS, type RatioHeading, type StepHeading } from './capacity-gap-model';

type Column = DataTableColumn<CapacityGapRowView>;

export interface CapacityGapTableProps {
  rows: readonly CapacityGapRowView[];
  /** the Unit column, only while the scope can hold several units (ruling 10) */
  showUnit: boolean;
  /** the product's profile, for roles that open Profiles & rates (ruling 11) */
  profileTo?: (row: CapacityGapRowView) => string;
}

/** A heading broken after its sign, with the step's whole muted and in normal case under it (rulings 14, 22). */
function SplitHeading({ lines, whole }: { lines: readonly string[]; whole?: string }) {
  return (
    <>
      {lines.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
      {whole && <span className="mt-0.5 block font-normal normal-case tracking-normal text-muted-foreground">{whole}</span>}
    </>
  );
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
        <Link to={profileTo(row)} className="font-medium text-primary underline underline-offset-4">
          {productLabel(row)}
        </Link>
      ) : (
        productLabel(row)
      )}
    </span>
  ),
});

/** Today's column order: each chain kind and the step after it, the two ratios, then the references. */
function columnsOf({ showUnit, profileTo }: Omit<CapacityGapTableProps, 'rows'>): Column[] {
  const [nameplateStep, demonstratedStep, sustainedStep] = STEP_HEADINGS;
  return [
    ...(showUnit ? [{ id: 'unit', header: 'Unit', nowrap: true, cell: (row: CapacityGapRowView) => row.unitName }] : []),
    productColumn(profileTo),
    kindColumn('nameplate'),
    stepColumn(nameplateStep),
    kindColumn('demonstrated'),
    stepColumn(demonstratedStep),
    kindColumn('sustained'),
    stepColumn(sustainedStep),
    kindColumn('planning'),
    ...RATIO_HEADINGS.map(ratioColumn),
    ...REFERENCE_KINDS.map(kindColumn),
  ];
}

/** One row per approved profile: the rate kinds in chain order, the server's step after each, then the ratios. */
export function CapacityGapTable({ rows, showUnit, profileTo }: CapacityGapTableProps) {
  const columns = useMemo(() => columnsOf({ showUnit, profileTo }), [showUnit, profileTo]);
  return (
    <DataTable
      caption="Capacity gap by unit and product"
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.profileId}
      pager="client"
      density="compact"
      scrollable
    />
  );
}
