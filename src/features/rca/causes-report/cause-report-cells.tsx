import { Link } from 'react-router-dom';
import type { RcaCauseReportItemView } from '@/api/v2/types/rca-cause-report';
import { USD_DIGITS, usdEntries } from '@/features/ux-kit/format/money-format';
import { NumberText } from '@/features/ux-kit/number-text';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { causeCasesHref, causeText } from './cause-report-model';

/** The row's name in the plain table text (the whole row opens, no link look); the link is the keyboard path. */
const NAME_LINK_CLASS = 'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** What the whole row (and its bar) opens: RCA analysis filtered by the code. */
const casesTitle = (item: RcaCauseReportItemView) => `${causeText(item)}: open the investigations naming it`;

/**
 * The cause's name, the row's keyboard path to the investigations naming the code (the whole row opens them). One value
 * per cell (owner 14 Dec 2026): the code has its own column.
 */
export function CauseLink({ item }: { item: RcaCauseReportItemView }) {
  return (
    <Link to={causeCasesHref(item.causeCodeId)} className={NAME_LINK_CLASS} data-testid="cause-report-cause" data-code={item.code} aria-label={casesTitle(item)} title={casesTitle(item)}>
      {item.name}
    </Link>
  );
}

/** A neutral "Retired" badge on a code that can no longer be assigned (rulings S8, 22.4); its meaning on hover. */
export function RetiredBadge({ item }: { item: RcaCauseReportItemView }) {
  if (item.active) return null;
  return (
    <StatusBadge tone="neutral" data-testid="cause-report-retired" title="This code can no longer be assigned; its investigations still count.">
      Retired
    </StatusBadge>
  );
}

/** The name and, on a retired code, its badge: the Cause cell. */
export function CauseCell({ item }: { item: RcaCauseReportItemView }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <CauseLink item={item} />
      <RetiredBadge item={item} />
    </span>
  );
}

/**
 * The approved loss as reported (ruling S7): in US dollars a bare amount under the heading's currency, or with it
 * (`withCurrency`, the phone line); "Not valued" and "No approved loss" stay words, never 0.
 */
export function LossCell({ item, withCurrency = false }: { item: RcaCauseReportItemView; withCurrency?: boolean }) {
  const values = usdEntries(item.approvedLoss.values ?? [], (value) => value.currency);
  if (item.approvedLoss.lines === 0 || values.length === 0) return <span className="text-muted-foreground">No approved loss</span>;
  return (
    <span className="inline-flex flex-col items-end" data-testid="cause-report-loss">
      {values.map((value) => (
        <span key={value.currency} data-status={value.status}>
          {value.amount === null ? (
            <span className="text-muted-foreground">Not valued</span>
          ) : withCurrency ? (
            <Quantity value={value.amount} uom={value.currency} fractionDigits={USD_DIGITS} />
          ) : (
            <NumberText value={value.amount} fractionDigits={USD_DIGITS} />
          )}
          {value.status === 'mixed' && <span className="ml-1 text-muted-foreground">(partly valued)</span>}
        </span>
      ))}
    </span>
  );
}
