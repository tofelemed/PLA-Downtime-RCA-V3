import { useFxRates } from '@/api/v2/queries/valuation';
import type { VersionState } from '@/api/v2/types/profiles';
import { useUrlParam } from '@/features/codes-admin/hooks/use-url-param';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { Section } from '@/features/ux-kit/page-layout';
import { FinanceCardActions } from '../finance-header-actions';
import { fxRatesHelp } from '../model/finance-help';
import { FxRateTable } from './fx-rate-table';

/** Empty list: a filter that matches nothing, or no rate yet (the next step). */
const FILTERED_EMPTY = 'No exchange rates match these filters.';
const NO_RATES = 'Add an exchange rate draft; without an approved rate, amounts stay in the currency they were entered in.';

const PAIRS = ['', 'USD-IRR', 'IRR-USD'] as const;
const STATES = ['', 'draft', 'approved', 'retired'] as const;
type Pair = (typeof PAIRS)[number];
type State = (typeof STATES)[number];
const PAIR_LABELS: Readonly<Record<Pair, string>> = { '': 'All currency pairs', 'USD-IRR': 'USD → IRR', 'IRR-USD': 'IRR → USD' };
const STATE_LABELS: Readonly<Record<State, string>> = { '': 'All states', draft: 'Draft', approved: 'Approved', retired: 'Retired' };

/** Ruling 7: "All currency pairs" and "All states", unlabelled, kept in the address (`pair`, `state`); one summary button on a phone. */
function FxScopeBand({ pair, state, onPair, onState }: { pair: Pair; state: State; onPair: (p: Pair) => void; onState: (s: State) => void }) {
  return (
    <PageBand label="Exchange rates scope" summary={`${PAIR_LABELS[pair]} · ${STATE_LABELS[state]}`} testId="fx-band">
      <BandSelect id="fxPairFilter" label="Currencies" value={pair} options={PAIRS} labelOf={(p) => PAIR_LABELS[p]} onChange={onPair} widthClass="sm:w-56" />
      <BandSelect id="fxStateFilter" label="State" value={state} options={STATES} labelOf={(s) => STATE_LABELS[s]} onChange={onState} widthClass="sm:w-56" />
    </PageBand>
  );
}

/**
 * The approved, dated exchange rate table (plan 2.6, D08 Q2): versions per currency pair, `1 from = rate
 * to`, half-open validity; the band's filters in the URL; a row opens the version (approve / retire there). A loss
 * whose date no approved rate covers keeps no amount in the other currency — nothing is estimated. "Add exchange rate
 * draft" and the help are in the card head (page 55 ruling 7).
 */
export function FxRatesTab() {
  const [pair, setPair] = useUrlParam('pair', PAIRS, '');
  const [state, setState] = useUrlParam('state', STATES, '');
  const [fromCurrency, toCurrency] = pair ? pair.split('-') : [undefined, undefined];
  const rates = useFxRates({ fromCurrency, toCurrency, state: (state || undefined) as VersionState | undefined });
  return (
    <div className="space-y-4" data-testid="fx-rates-tab">
      <FxScopeBand pair={pair} state={state} onPair={setPair} onState={setState} />
      <Section framed title="Exchange rates" titleHidden actions={<FinanceCardActions tab="fx" />} help={fxRatesHelp()}>
        <FxRateTable rates={rates.rows} pager={rates.pager} status={rates.status} empty={{ title: 'No exchange rates', text: pair || state ? FILTERED_EMPTY : NO_RATES }} />
      </Section>
    </div>
  );
}
