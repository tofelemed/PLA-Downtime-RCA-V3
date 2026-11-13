import { useLocation, useSearchParams } from 'react-router-dom';
import type { LedgerKind, RevisionSelector } from '@/api/v2/types/period-overview';
import { periodSelection, withPeriodSelection } from '../model/period-navigation';

/**
 * The period page's revision and ledger choice, read from and written to the URL (`view`, `ledger`); every other
 * parameter stays, and so does the navigation state the page was opened with (its exits: the event origin, the grid's
 * filters; page 10 ruling 6). The band's selects and the workspace use the same address.
 */
export function usePeriodSelection() {
  const [search, setSearch] = useSearchParams();
  const { state } = useLocation();
  const { view, ledger } = periodSelection(search);
  return {
    view,
    ledger,
    onView: (next: RevisionSelector) => setSearch(withPeriodSelection(search, 'view', next), { state }),
    onLedger: (next: LedgerKind) => setSearch(withPeriodSelection(search, 'ledger', next), { state }),
    /** `?view=…&ledger=…` and the rest, kept on section links and steps */
    query: search.size ? `?${search}` : '',
  };
}
