import type { RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { USD_DIGITS } from '@/features/ux-kit/format/money-format';
import { NumberText } from '@/features/ux-kit/number-text';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { CutText } from '../components/cut-text';
import { NOT_VERIFIABLE } from '../components/outcome-realized';
import { CompactCounts } from './portfolio-cells';
import { realizedState, verdictParts } from './portfolio-model';
import { RealizedLine } from './realized-text';

interface MoneyCellProps {
  row: RcaPortfolioRowView;
  currency: string;
  /** the phone line names the currency; the table's heading carries it (ruling S7) */
  withCurrency?: boolean;
  /** the wide table: "No approved loss" reads "—" with the words on its hover and for screen readers (owner 16 Dec 2026) */
  compact?: boolean;
}

/** An absent figure as "—", its words on hover and for screen readers. */
function Absent({ words }: { words: string }) {
  return (
    <span className="text-muted-foreground" title={words}>
      <span aria-hidden>—</span>
      <span className="sr-only">{words}</span>
    </span>
  );
}

/** An amount bare under the heading's currency, or with it on a phone line. */
function Amount({ amount, currency, withCurrency }: { amount: string; currency: string; withCurrency?: boolean }) {
  const digits = USD_DIGITS;
  return withCurrency ? <Quantity value={amount} uom={currency} fractionDigits={digits} /> : <NumberText value={amount} fractionDigits={digits} />;
}

/** The approved loss in US dollars as reported (ruling 23.10); absent, unreported or unvalued said in words, never 0. */
export function ApprovedLossCell({ row, currency, withCurrency, compact = false }: MoneyCellProps) {
  const value = row.approvedLoss.values?.find((v) => v.currency === currency);
  if (row.approvedLoss.lines === 0) return compact ? <Absent words="No approved loss" /> : <span className="text-muted-foreground">No approved loss</span>;
  if (!value) return <span className="text-muted-foreground">Not reported in {currency}</span>;
  if (value.amount === null) return <span className="text-muted-foreground">Not valued</span>;
  return (
    <span className="inline-flex flex-col items-end" data-testid="portfolio-approved" data-status={value.status}>
      <Amount amount={value.amount} currency={value.currency} withCurrency={withCurrency} />
      {value.status === 'mixed' && <span className="text-xs text-muted-foreground">(partly valued)</span>}
    </span>
  );
}

/** The owners' claims in US dollars, "No claim" when none (23.9); claims in another currency counted, never converted. */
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

/**
 * The verdicts of the row's actions in the app's words (ruling 23.7), one value (owner 16 Dec 2026): the one non-zero
 * count ("2 Not verified yet"), else "Mixed" with the counts on its hover; "None" when all are zero (F2).
 */
export function VerdictsCell({ row }: { row: RcaPortfolioRowView }) {
  const { number } = useNumberFormat();
  return <CompactCounts parts={verdictParts(row.effectiveness, number)} widthClass="max-w-[9rem]" testId="portfolio-verdicts" />;
}

/** Why the row shows no realised figure yet (owner P03 D14), on its hover. */
function notVerifiableReason(count: number, number: (value: number) => string): string {
  const actions = count === 1 ? 'action reads' : 'actions read';
  return `${number(count)} ${actions} “Not enough evidence yet”: no realized difference until the verdict is Effective or Not effective`;
}

/** Why the figure leaves some actions out (owner P03 D14), on its hover. */
function leftOutReason(count: number, number: (value: number) => string): string | undefined {
  if (count === 0) return undefined;
  const actions = count === 1 ? 'action reading' : 'actions reading';
  return `Leaves out ${number(count)} ${actions} “Not enough evidence yet”`;
}

/**
 * Realized difference per measure, the word carrying the sign (ruling 23.8, F3b), over the verified evaluations only
 * (owner P03 D14). "Not verifiable yet" when no verified figure exists while an action reads "Not enough evidence yet";
 * "Not evaluated" until an action has a measured verdict.
 */
export function RealizedCell({ row }: { row: RcaPortfolioRowView }) {
  const { number } = useNumberFormat();
  const state = realizedState(row);
  if (state === 'not_verifiable') {
    return (
      <span tabIndex={0} className="text-muted-foreground" title={notVerifiableReason(row.effectiveness.insufficientEvidence, number)} data-testid="portfolio-not-verifiable">
        {NOT_VERIFIABLE}
      </span>
    );
  }
  if (state === 'not_evaluated') return <span className="text-muted-foreground">Not evaluated</span>;
  const leftOut = leftOutReason(row.effectiveness.insufficientEvidence, number);
  return (
    <span className="inline-flex flex-col items-end" data-testid="portfolio-realized" title={leftOut}>
      {row.realized.map((entry) => (
        <CutText key={entry.metric} widthClass="max-w-[9rem]" titleNote={leftOut}>
          <RealizedLine entry={entry} />
        </CutText>
      ))}
    </span>
  );
}
