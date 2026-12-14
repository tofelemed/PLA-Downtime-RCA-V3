import type { ValuationRateView } from '@/api/v2/types/profiles';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { USD_RATE_DIGITS } from '@/features/ux-kit/format/money-format';
import { labelOf, VALUATION_BASIS_LABELS } from '@/features/ux-kit/labels';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { Quantity } from '@/features/ux-kit/quantity';
import { VersionCell, VersionNumberCell, VersionStateCell } from '../components/version-cell';
import { retireInForceNote } from './version-actions-model';
import { VersionActions } from './version-actions';

type Column = DataTableColumn<ValuationRateView>;

export interface ValuationColumnsInput {
  timezone: string;
  /** finance approvers only (page 53 ruling 9) */
  withActions: boolean;
  /** 640 px and wider: the table; narrower: one stacked column (ruling 25) */
  wide: boolean;
}

const basisOf = (rate: ValuationRateView) => <span data-testid="valuation-row">{labelOf(VALUATION_BASIS_LABELS, rate.basis)}</span>;

// as recorded, its currency named (Ask 53.4; USD only since owner decision 9)
const valueOf = (r: ValuationRateView) => <Quantity value={r.value} uom={r.currency ? `${r.currency}/${r.perUom}` : `per ${r.perUom}`} fractionDigits={USD_RATE_DIGITS} />;
const effectiveOf = (r: ValuationRateView, timezone: string) => <PlantTimeRange short className="whitespace-nowrap" from={r.effectiveFrom} to={r.effectiveTo} tz={timezone} />;
const actionsOf = (r: ValuationRateView, timezone: string) => (
  <VersionActions
    resource="valuation-rates"
    id={r.id}
    state={r.state}
    timezone={timezone}
    authorId={r.createdBy}
    confirmApprove
    version={r.version}
    retireNote={r.inForce === true ? retireInForceNote('valuation-rates', labelOf(VALUATION_BASIS_LABELS, r.basis)) : undefined}
  />
);

function wideColumns({ timezone, withActions }: ValuationColumnsInput): Column[] {
  const columns: Column[] = [
    { id: 'basis', header: 'Basis', cell: (r) => basisOf(r) },
    { id: 'version', header: 'Version', cell: (r) => <VersionNumberCell version={r} timezone={timezone} /> },
    { id: 'state', header: 'State', cell: (r) => <VersionStateCell version={r} /> },
    { id: 'value', header: 'Value', align: 'right', nowrap: true, cell: valueOf },
    { id: 'effective', header: 'Effective', nowrap: true, cell: (r) => effectiveOf(r, timezone) },
  ];
  return withActions ? [...columns, { id: 'actions', header: 'Actions', cell: (r) => actionsOf(r, timezone) }] : columns;
}

/** Ruling 25: basis; version and badges; value as recorded; effective; actions. */
function stackedColumn({ timezone, withActions }: ValuationColumnsInput): Column {
  return {
    id: 'basis',
    header: 'Valuation rate',
    cell: (r) => (
      <StackedCell
        lines={[
          { parts: [basisOf(r)], tone: 'strong' },
          { parts: [<VersionCell key="version" version={r} timezone={timezone} />] },
          { parts: [valueOf(r)], keepWhole: true },
          { parts: [effectiveOf(r, timezone)], keepWhole: true },
        ]}
        action={withActions ? actionsOf(r, timezone) : undefined}
      />
    ),
  };
}

/** The valuation rate table's columns (page 53 rulings 5, 14, 25). */
export function valuationRateColumns(input: ValuationColumnsInput): Column[] {
  return input.wide ? wideColumns(input) : [stackedColumn(input)];
}
