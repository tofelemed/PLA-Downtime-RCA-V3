import type { LedgerKind } from '@/api/v2/types/period-overview';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/features/ux-kit/controls/toggle-group';
import { segmentSizeClasses, useControlPlace } from '@/features/ux-kit/controls/control-place';
import { cn } from '@/lib/utils';
import { REVISION_OPTIONS } from '../reports/revision-options';
import { FIELD_CLASS, useSelectClass } from './filter-classes';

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
  const selectClass = useSelectClass();
  const segment = segmentSizeClasses(useControlPlace() ?? 'header');
  if (!showLedger && !showApproved) return null;
  return (
    <>
      {showLedger && (
        <div className={FIELD_CLASS}>
          <Label id="pla-ledger-label" className="sr-only">Ledger</Label>
          <ToggleGroup type="single" size="sm" value={ledger} onValueChange={(next) => next && onChange({ ledger: next as LedgerKind })} aria-labelledby="pla-ledger-label" className={cn('justify-start gap-0.5 rounded-md border', segment.track)} data-testid="pla-scope-toggles">
            <ToggleGroupItem value="plan" className={segment.item} data-testid="ledger-plan">
              Plan
            </ToggleGroupItem>
            <ToggleGroupItem value="capacity" className={segment.item} data-testid="ledger-capacity">
              Capacity
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}
      {showApproved && (
        <div className={FIELD_CLASS}>
          <Label htmlFor="pla-revision" className="sr-only">Revision</Label>
          <select id="pla-revision" data-testid={revisionTestId} className={selectClass} value={approvedOnly ? 'approved' : 'shown'} onChange={(e) => onChange({ approvedOnly: e.target.value === 'approved' })}>
            <option value="approved">{REVISION_OPTIONS.approved}</option>
            <option value="shown">{REVISION_OPTIONS.shown}</option>
          </select>
        </div>
      )}
    </>
  );
}
