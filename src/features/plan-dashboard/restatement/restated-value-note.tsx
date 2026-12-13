import { Link } from 'react-router-dom';
import { useRestatement } from '@/api/v2/queries/restatement';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { usdEntries, formatCurrencyAmount } from '@/features/ux-kit/format/money-format';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

const amount = (value: string | null, currency: string, digits: ReturnType<typeof useNumberFormat>['digits']) =>
  value === null ? `— ${currency} (not valued)` : formatCurrencyAmount(value, currency, digits);

/**
 * QA planning (Value note): when the shown revision restates an approved one and its loss value changed, the
 * Value section says so — old → new in US dollars, the server's restatement figures only — and
 * links to the restatement on the History tab (owner P02). Nothing for a period never restated or a quantity-only change.
 */
export function RestatedValueNote({ view, historyHref }: { view: ReconciliationView; historyHref: string }) {
  const { digits } = useNumberFormat();
  const query = useRestatement(view.revision.supersedesId ? view.periodId : null, view.revision.revision);
  const values = query.data?.values;
  const changed = (values?.currencies ?? []).filter((row) => row.delta !== null && row.delta !== '0');
  const [row] = usdEntries(changed, (r) => r.currency);
  if (!query.data || !row) return null;
  return (
    <p className="rounded-md border p-2 text-sm" data-testid="restated-value-note">
      Restated from approved revision {query.data.supersededRevision}: loss value was {amount(row.old, row.currency, digits)}, now {amount(row.new, row.currency, digits)}.{' '}
      <Link className={LINK_CLASS} to={`${historyHref}#restatement`}>
        See the restatement in History
      </Link>
    </p>
  );
}
