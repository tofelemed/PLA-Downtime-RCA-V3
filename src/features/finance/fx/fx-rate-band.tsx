import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLoadAllPages } from '@/api/v2/queries/use-load-all-pages';
import { flattenPages, useV2InfiniteList } from '@/api/v2/queries/use-v2-list';
import type { FxRateView } from '@/api/v2/types/valuation';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { FX_RATE_TYPE_LABELS, labelOf } from '@/features/ux-kit/labels';
import { FX_PATH } from '../model/finance-save-results';

const EXIT = 'text-sm font-medium text-primary hover:underline';

/** "USD → IRR · Version 1 · Economic": the rate table's name without its explanation in brackets. */
function rateOptionLabel(rate: FxRateView): string {
  const table = labelOf(FX_RATE_TYPE_LABELS, rate.rateType).split(' (')[0];
  return `${rate.fromCurrency} → ${rate.toCurrency} · Version\u00a0${rate.version} · ${table}`;
}

/** Every exchange-rate version for the selector: the first page at once, the rest when the field is used. */
function useRateOptions() {
  const query = useV2InfiniteList<FxRateView>({ resource: 'valuation', path: '/fx-rates', query: { limit: 200 }, key: { filters: { kind: 'fx-rate-options' } } });
  const loadAll = useLoadAllPages(query);
  const { data } = query;
  const options = useMemo(() => flattenPages(data?.pages).map((rate) => ({ value: rate.id, label: rateOptionLabel(rate) })), [data]);
  return { options, loadAll };
}

export interface FxRateBandProps {
  fxId: string | null;
  /** the shown version once loaded (the field names it while the options load) */
  rate: FxRateView | undefined;
}

/**
 * The exchange-rate page's band (page 55 ruling 13, F19): the rate selector (`ObjectSearchSelect` single, every version,
 * the remaining pages read when the field is used; choosing opens it) and "All exchange rates ↗" at the end. A
 * one-control band never folds (UI review 55.7): below 640 px the selector takes the width, the link under it.
 */
export function FxRateBand({ fxId, rate }: FxRateBandProps) {
  const navigate = useNavigate();
  const { options, loadAll } = useRateOptions();
  const name = rate ? rateOptionLabel(rate) : 'Exchange rate';
  const end = (
    <Link to={FX_PATH} className={EXIT} data-testid="fx-list-exit">
      All exchange rates
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label="Exchange rate" end={end} testId="fx-band">
      <div className="min-w-0 max-w-full" onFocus={() => void loadAll()} onPointerDown={() => void loadAll()}>
        <ObjectSearchSelect
          mode="single"
          label="Exchange rate"
          allLabel={name}
          selectedLabel={rate ? name : undefined}
          widthClass="sm:w-[24rem]"
          options={options}
          selected={fxId ? [fxId] : []}
          onChange={(next) => next[0] && next[0] !== fxId && navigate(`/finance/fx/${next[0]}`)}
          testId="fx-select"
        />
      </div>
    </PageBand>
  );
}
