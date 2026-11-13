import type { RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { currencyDigits } from '@/features/display-currency/money-format';
import { NumberText } from '@/features/ux-kit/number-text';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { CountParts } from './portfolio-cells';
import { NO_COUNTS, verdictParts } from './portfolio-model';
import { RealizedLine } from './realized-text';

interface MoneyCellProps {
  row: RcaPortfolioRowView;
  currency: string;
  /** the phone line names the currency; the table's heading carries it (ruling S7) */
  withCurrency?: boolean;
}

/** An amount bare under the heading's currency, or with it on a phone line. */
function Amount({ amount, currency, withCurrency }: { amount: string; currency: string; withCurrency?: boolean }) {
  const digits = currencyDigits(currency);
  return withCurrency ? <Quantity value={amount} uom={currency} fractionDigits={digits} /> : <NumberText value={amount} fractionDigits={digits} />;
}

/** The approved loss in the display currency as reported (ruling 23.10); absent, unreported or unvalued said in words, never 0. */
export function ApprovedLossCell({ row, currency, withCurrency }: MoneyCellProps) {
  const value = row.approvedLoss.values?.find((v) => v.currency === currency);
  if (row.approvedLoss.lines === 0) return <span className="text-muted-foreground">No approved loss</span>;
  if (!value) return <span className="text-muted-foreground">Not reported in {currency}</span>;
  if (value.amount === null) return <span className="text-muted-foreground">Not valued</span>;
  return (
    <span className="inline-flex flex-col items-end" data-testid="portfolio-approved" data-status={value.status}>
      <Amount amount={value.amount} currency={value.currency} withCurrency={withCurrency} />
      {value.status === 'mixed' && <span className="text-xs text-muted-foreground">(partly valued)</span>}
      {value.fxProvisional && <span className="text-xs text-warning">(provisional exchange rate)</span>}
    </span>
  );
}

/** The owners' claims in the display currency, "No claim" when none (23.9); claims in another currency counted, never converted. */
export function ClaimedCell({ row, currency, withCurrency }: MoneyCellProps) {
  const { number } = useNumberFormat();
  const claim = row.claimedAvoided?.find((c) => c.currency === currency);
  return (
    <span className="inline-flex flex-col items-end" data-testid="portfolio-claimed">
      {claim ? <Amount amount={claim.amount} currency={claim.currency} withCurrency={withCurrency} /> : <span className="text-muted-foreground">No claim</span>}
      {row.claimsInOtherCurrencies > 0 && <span className="text-xs text-muted-foreground">+{number(row.claimsInOtherCurrencies)} in another currency</span>}
    </span>
  );
}

/** The verdicts of the row's actions in the app's words (ruling 23.7), only the non-zero counts; "None" when all are zero (F2). */
export function VerdictsCell({ row }: { row: RcaPortfolioRowView }) {
  const { number } = useNumberFormat();
  const parts = verdictParts(row.effectiveness, number);
  return (
    <span className={parts.length === 0 ? 'text-muted-foreground' : 'text-xs'} data-testid="portfolio-verdicts">
      {parts.length === 0 ? NO_COUNTS : <CountParts parts={parts} />}
    </span>
  );
}

/** Realised difference per measure, sign as sent (ruling 23.8); "Not evaluated" until an action has a measured verdict. */
export function RealizedCell({ row }: { row: RcaPortfolioRowView }) {
  if (row.realized.length === 0) return <span className="text-muted-foreground">Not evaluated</span>;
  return (
    <span className="inline-flex flex-col items-end text-xs" data-testid="portfolio-realized">
      {row.realized.map((entry) => (
        <RealizedLine key={entry.metric} entry={entry} />
      ))}
    </span>
  );
}
