import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { LedgerKind, RevisionSelector } from '@/api/v2/types/period-overview';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { Button } from '@/features/ux-kit/controls/button';
import { LEDGER_LABELS, REVISION_SELECTOR_LABELS } from '@/features/ux-kit/labels';
import { PageHeader } from '@/features/ux-kit/page-layout';
import { usePeriodName } from '../hooks/use-period-name';
import { usePeriodSelection } from '../hooks/use-period-selection';
import { eventOrigin, periodParentOf } from '../model/period-exits';
import { BAND_CHOICES, type PeriodSection } from '../model/period-navigation';
import type { PeriodScope } from '../model/period-plan';
import { PeriodSelect } from './period-select';

/** What the shown revision allows in the header selects; unknown while it loads (none shown). */
export interface PeriodChoices {
  canShowApproved: boolean;
  declared: boolean;
}

export interface PeriodPageHeaderProps {
  /** null at `/periods/:periodId` (a period without a plan) */
  planId: string | null;
  periodId: string;
  section: PeriodSection;
  scope: PeriodScope | null;
  timezone: string;
  /** the shown revision's grain (its reconciliation); unknown while it loads */
  isDayGrain?: boolean;
  choices?: PeriodChoices;
  /** the role's workflow actions (the ready revision only): secondary, More, then the primary */
  actions?: ReactNode;
}

const VIEWS: readonly RevisionSelector[] = ['current', 'approved'];
const LEDGERS: readonly LedgerKind[] = ['plan', 'capacity'];

/**
 * The header selects the tab reads (owner P02 D9): the revision only when an approved revision exists (or the address
 * asks for it), the ledger only on a computed period (a declared period has no capacity ledger, invariant 14).
 */
function HeaderSelects({ section, choices }: { section: PeriodSection; choices: PeriodChoices | undefined }) {
  const selection = usePeriodSelection();
  if (!choices) return null;
  const read = BAND_CHOICES[section];
  const revision = read.includes('view') && (choices.canShowApproved || selection.view === 'approved');
  const ledger = read.includes('ledger') && (!choices.declared || selection.ledger === 'capacity');
  return (
    <>
      {revision && <BandSelect id="periodView" label="Revision shown" value={selection.view} options={VIEWS} labelOf={(value) => REVISION_SELECTOR_LABELS[value]} onChange={selection.onView} widthClass="sm:w-44" />}
      {ledger && <BandSelect id="periodLedger" label="Ledger" value={selection.ledger} options={LEDGERS} labelOf={(value) => LEDGER_LABELS[value]} onChange={selection.onLedger} widthClass="sm:w-40" />}
    </>
  );
}

/** "Back to the event", grey, when the period was opened from an event (SME D5). */
function BackToEvent() {
  const { state } = useLocation();
  const to = eventOrigin(state);
  if (!to) return null;
  return (
    <Button variant="secondary" size="sm" asChild>
      <Link to={to}>Back to the event</Link>
    </Button>
  );
}

/**
 * The period page's title line (owner P02, 13 Dec 2026): "Period accounting › 8 Nov · Night shift", the parent the way
 * back to the register with the list it was opened with; top right the period dropdown, the selects the tab reads, the
 * way back to an event and the role's workflow actions. It stays while the period loads or fails, so another period
 * can be chosen.
 */
export function PeriodPageHeader({ planId, periodId, section, scope, timezone, isDayGrain, choices, actions }: PeriodPageHeaderProps) {
  const { state } = useLocation();
  const { canViewAnalysis } = useCapabilities();
  const name = usePeriodName(periodId, isDayGrain) ?? 'Period';
  return (
    <PageHeader
      parent={periodParentOf(state, canViewAnalysis)}
      title={name}
      documentTitle={false}
      actions={
        <>
          <PeriodSelect planId={planId} periodId={periodId} section={section} scope={scope} timezone={timezone} isDayGrain={isDayGrain} />
          <HeaderSelects section={section} choices={choices} />
          <BackToEvent />
          {actions}
        </>
      }
    />
  );
}
