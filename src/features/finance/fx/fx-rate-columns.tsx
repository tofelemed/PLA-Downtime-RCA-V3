import type { FxRateView } from '@/api/v2/types/valuation';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { InForceBadge } from '@/features/ux-kit/in-force-badge';
import { FX_RATE_TYPE_LABELS, labelOf } from '@/features/ux-kit/labels';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { ProvisionalRateBadge } from '../components/provisional-rate-badge';
import type { DigitSystem } from '@/lib/dates';
import type { FinanceDates } from '../hooks/use-finance-dates';
import { fxRateText } from '../model/fx-rate-text';

type Column = DataTableColumn<FxRateView>;

export interface FxColumnsInput {
  dates: FinanceDates;
  digits: DigitSystem;
  /** 640 px and wider: the table; narrower: one stacked column (ruling 18) */
  wide: boolean;
}

/** "USD → IRR", the row marker the specs read. */
const pairOf = (rate: FxRateView) => (
  <span data-testid="fx-row" data-source={rate.source ?? ''} data-state={rate.state}>
    {rate.fromCurrency} → {rate.toCurrency}
  </span>
);

/** "Version 1" with its state, "Provisional" (warning) and "In force" (ruling 7). */
const versionOf = (rate: FxRateView) => (
  <span className="inline-flex flex-wrap items-center gap-1.5">
    <span className="whitespace-nowrap">Version {rate.version}</span>
    <VersionStateBadge state={rate.state} />
    <ProvisionalRateBadge provisional={rate.provisional} />
    {rate.inForce === true && <InForceBadge />}
  </span>
);

/** As recorded, in tabular figures (no monospace, design system §8); nothing converted (ruling 19). */
const rateOf = (rate: FxRateView, digits: FxColumnsInput['digits']) => (
  <span className="tabular-nums" data-testid="fx-rate">
    {fxRateText(rate, digits)}
  </span>
);

const validOf = (rate: FxRateView, dates: FinanceDates) => (
  <span className="whitespace-nowrap" title={dates.fullValidity(rate.effectiveFrom, rate.effectiveTo)}>
    {dates.listValidity(rate.effectiveFrom, rate.effectiveTo)}
  </span>
);
const tableOf = (rate: FxRateView) => <span data-testid="fx-type">{labelOf(FX_RATE_TYPE_LABELS, rate.rateType)}</span>;
const sourceOf = (rate: FxRateView) => rate.source ?? 'Not stated';

function wideColumns({ dates, digits }: FxColumnsInput): Column[] {
  return [
    { id: 'pair', header: 'Currencies', nowrap: true, cell: pairOf },
    { id: 'version', header: 'Version', cell: versionOf },
    { id: 'rate', header: 'Rate', align: 'right', nowrap: true, cell: (r) => rateOf(r, digits) },
    { id: 'valid', header: 'Valid', nowrap: true, cell: (r) => validOf(r, dates) },
    { id: 'type', header: 'Rate table', cell: tableOf },
    { id: 'source', header: 'Source', cell: sourceOf },
  ];
}

/** Ruling 18: pair and version; rate; validity; rate table · source. */
function stackedColumn({ dates, digits }: FxColumnsInput): Column {
  return {
    id: 'pair',
    header: 'Exchange rate',
    cell: (r) => (
      <StackedCell
        lines={[
          { parts: [pairOf(r)], tone: 'strong' },
          { parts: [versionOf(r)] },
          { parts: [rateOf(r, digits)], keepWhole: true },
          { parts: [validOf(r, dates)], keepWhole: true },
          { parts: [tableOf(r), sourceOf(r)], tone: 'muted' },
        ]}
      />
    ),
  };
}

/** The exchange-rate table's columns (page 55 rulings 7, 18). */
export function fxRateColumns(input: FxColumnsInput): Column[] {
  return input.wide ? wideColumns(input) : [stackedColumn(input)];
}
