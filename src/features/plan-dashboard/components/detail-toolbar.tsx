import type { LedgerKind, RevisionSelector } from '@/api/v2/types/period-overview';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { LEDGER_LABELS, REVISION_SELECTOR_LABELS } from '@/features/ux-kit/labels';

export interface DetailToolbarProps {
  view: RevisionSelector;
  onView: (view: RevisionSelector) => void;
  ledger: LedgerKind;
  onLedger: (ledger: LedgerKind) => void;
  canShowApproved: boolean;
  /** a declared period: no capacity ledger is computed (invariant 14) */
  declared?: boolean;
  /** the ledger select too; false on a tab the ledger does not change (UI review 10.7); default true */
  withLedger?: boolean;
}

const VIEWS: readonly RevisionSelector[] = ['current', 'approved'];
const LEDGERS: readonly LedgerKind[] = ['plan', 'capacity'];
/** one width for both selects in the band line, whatever their options say; full width in the phone sheet */
const FIELD_WIDTH = 'sm:w-44';

/**
 * The band's second line on the period page (page 10 ruling 5): the revision shown and the ledger, as selects named by
 * their options. An option that cannot be chosen says why ("Approved revision — none yet", "Capacity ledger — not
 * computed (declared basis)"); the one in the address stays shown. A fragment, so the selects sit in the line's row.
 */
export function DetailToolbar({ view, onView, ledger, onLedger, canShowApproved, declared = false, withLedger = true }: DetailToolbarProps) {
  const viewReason = (value: RevisionSelector) => (value === 'approved' && !canShowApproved && view !== 'approved' ? 'none yet' : null);
  const ledgerReason = (value: LedgerKind) => (value === 'capacity' && declared && ledger !== 'capacity' ? 'not computed (declared basis)' : null);
  return (
    <>
      <BandSelect id="periodView" label="Revision shown" value={view} options={VIEWS} labelOf={(value) => REVISION_SELECTOR_LABELS[value]} reasonOf={viewReason} onChange={onView} widthClass={FIELD_WIDTH} />
      {withLedger && <BandSelect id="periodLedger" label="Ledger" value={ledger} options={LEDGERS} labelOf={(value) => LEDGER_LABELS[value]} reasonOf={ledgerReason} onChange={onLedger} widthClass={FIELD_WIDTH} />}
    </>
  );
}
