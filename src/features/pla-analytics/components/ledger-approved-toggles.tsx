import type { LedgerKind } from '@/api/v2/types/period-overview';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { REVISION_OPTIONS } from '../reports/revision-options';
import { FIELD_CLASS, SELECT_CLASS } from './filter-classes';

export interface LedgerApprovedTogglesProps {
  ledger: LedgerKind;
  approvedOnly: boolean;
  showLedger: boolean;
  showApproved: boolean;
  /** opt-in (Reports, page 40): the revision select's test id; "pla-approved" by default */
  revisionTestId?: string;
  onChange: (patch: { ledger?: LedgerKind; approvedOnly?: boolean }) => void;
}


/**
 * The ledger (plan / capacity, a segmented control) and the revision (approved only, or approved else the
 * draft — the Reports page's Revision select), the last controls of the PLA band. Named by their options; the
 * labels are for screen readers (owner page pattern, 11 Nov 2026).
 */
export function LedgerApprovedToggles({ ledger, approvedOnly, showLedger, showApproved, onChange, revisionTestId = 'pla-approved' }: LedgerApprovedTogglesProps) {
  if (!showLedger && !showApproved) return null;
  return (
    <>
      {showLedger && (
        <div className={FIELD_CLASS}>
          <Label id="pla-ledger-label" className="sr-only">Ledger</Label>
          <ToggleGroup type="single" size="sm" value={ledger} onValueChange={(next) => next && onChange({ ledger: next as LedgerKind })} aria-labelledby="pla-ledger-label" className="h-9 justify-start gap-0.5 rounded-md border p-0.5" data-testid="pla-scope-toggles">
            <ToggleGroupItem value="plan" className="h-7" data-testid="ledger-plan">
              Plan
            </ToggleGroupItem>
            <ToggleGroupItem value="capacity" className="h-7" data-testid="ledger-capacity">
              Capacity
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}
      {showApproved && (
        <div className={FIELD_CLASS}>
          <Label htmlFor="pla-revision" className="sr-only">Revision</Label>
          <select id="pla-revision" data-testid={revisionTestId} className={SELECT_CLASS} value={approvedOnly ? 'approved' : 'shown'} onChange={(e) => onChange({ approvedOnly: e.target.value === 'approved' })}>
            <option value="approved">{REVISION_OPTIONS.approved}</option>
            <option value="shown">{REVISION_OPTIONS.shown}</option>
          </select>
        </div>
      )}
    </>
  );
}
