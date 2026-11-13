import { Link } from 'react-router-dom';
import type { RcaCauseReportItemView } from '@/api/v2/types/rca-cause-report';
import { currencyDigits, entriesInCurrency } from '@/features/display-currency/money-format';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { NumberText } from '@/features/ux-kit/number-text';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { causeCasesHref, causeText } from './cause-report-model';

/** The cause, "CODE · Name", and a neutral "Retired" badge on a code that can no longer be assigned (rulings S8, 22.4). */
export function CauseCell({ item }: { item: RcaCauseReportItemView }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span>{causeText(item)}</span>
      {!item.active && (
        <StatusBadge tone="neutral" data-testid="cause-report-retired">
          Retired
        </StatusBadge>
      )}
    </span>
  );
}

/**
 * The investigations count is the drill (ruling 22.4, S9): a link to RCA analysis filtered by the code, with the exit
 * glyph; `text` is the bare count in the table, "2 investigations" on a phone line.
 */
export function CasesLink({ item, text }: { item: RcaCauseReportItemView; text: string }) {
  return (
    <Link
      to={causeCasesHref(item.causeCodeId)}
      className="font-medium text-primary underline-offset-2 hover:underline"
      data-testid="cause-report-cases"
      data-code={item.code}
      aria-label={`Open the investigations naming ${causeText(item)}`}
    >
      {text}
      <ExitGlyph />
    </Link>
  );
}

/**
 * The approved loss as reported (ruling S7): in the display currency a bare amount under the heading's currency, or
 * with it (`withCurrency`, the phone line); an amount only in another currency keeps its own; "Not valued" and "No
 * approved loss" stay words, never 0.
 */
export function LossCell({ item, currency, withCurrency = false }: { item: RcaCauseReportItemView; currency: string; withCurrency?: boolean }) {
  const values = item.approvedLoss.values ?? [];
  if (item.approvedLoss.lines === 0 || values.length === 0) return <span className="text-muted-foreground">No approved loss</span>;
  return (
    <span className="inline-flex flex-col items-end" data-testid="cause-report-loss">
      {entriesInCurrency(values, (value) => value.currency, currency).map((value) => (
        <span key={value.currency} data-status={value.status}>
          {value.amount === null ? (
            <span className="text-muted-foreground">Not valued</span>
          ) : withCurrency || value.currency !== currency ? (
            <Quantity value={value.amount} uom={value.currency} fractionDigits={currencyDigits(value.currency)} />
          ) : (
            <NumberText value={value.amount} fractionDigits={currencyDigits(value.currency)} />
          )}
          {value.status === 'mixed' && <span className="ml-1 text-xs text-muted-foreground">(partly valued)</span>}
          {value.fxProvisional && <span className="ml-1 text-xs text-warning">(provisional exchange rate)</span>}
        </span>
      ))}
    </span>
  );
}
