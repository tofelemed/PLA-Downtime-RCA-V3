import { Link, useLocation } from 'react-router-dom';
import type { EventReviewItemView, ProductionEventView } from '@/api/v2/types/events';
import { EventRcaChip } from '@/features/rca/components/event-rca-chip';
import { DurationText } from '@/features/ux-kit/duration-text';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { EntityIcon, StatusIcon } from '@/lib/icons';
import { revisionText } from '../model/event-header';
import type { EventIdentity } from '../model/event-identity';
import { dimensionLabel, stateChips } from '../model/event-states';
import { isProductionLoss } from '../model/production-loss';
import { AccountingStateChip } from './accounting-state-chip';
import { PeriodsLabel } from './periods-label';
import { VerificationChip } from './verification-chip';

/** The coding state with its glyph ("Not coded" warning, "Coded" / "Reviewed" success); its name is read by e2e. */
function CodingBadge({ event }: { event: ProductionEventView }) {
  const chip = stateChips(event.states).find((entry) => entry.dimension === 'coding');
  if (!chip) return null;
  return (
    <StatusBadge tone={chip.tone} icon={toneIcon(chip.tone)} aria-label={`${dimensionLabel('coding')}: ${chip.label}`} data-state-dimension="coding" data-state-value={chip.value}>
      {chip.label}
    </StatusBadge>
  );
}

/** "Superseded" / "Retracted" (neutral) when so; a live event's end is in the title. */
function ReplacedBadge({ event }: { event: ProductionEventView }) {
  const chip = stateChips(event.states).find((entry) => entry.dimension === 'physical');
  if (!chip || chip.value === 'open' || chip.value === 'closed') return null;
  return (
    <StatusBadge tone="neutral" aria-label={`${dimensionLabel('physical')}: ${chip.label}`}>
      {chip.label}
    </StatusBadge>
  );
}

/** "1 h", or "Ongoing 35 h 35 min" with the live glyph while open; a production loss day has no stop duration. */
function DurationBadge({ event }: { event: ProductionEventView }) {
  if (isProductionLoss(event)) return null;
  if (event.isOpen) {
    return (
      <StatusBadge tone="info" icon={StatusIcon.live} data-testid="event-duration">
        Ongoing <DurationText seconds={event.elapsedSeconds} />
      </StatusBadge>
    );
  }
  return (
    <StatusBadge tone="neutral" icon={StatusIcon.time} data-testid="event-duration">
      <DurationText seconds={event.durationSeconds} />
    </StatusBadge>
  );
}

/** The open source conflicts as one warning badge linking to their view (page 30 ruling 5). */
function ConflictsLink({ count }: { count: number }) {
  const location = useLocation();
  if (count === 0) return null;
  const params = new URLSearchParams(location.search);
  params.set('tab', 'conflicts');
  return (
    <Link to={`${location.pathname}?${params.toString()}`} state={location.state} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="strip-conflicts">
      <StatusBadge tone="warning" icon={toneIcon('warning')}>
        {count} source {count === 1 ? 'conflict' : 'conflicts'} to decide
      </StatusBadge>
    </Link>
  );
}

export interface EventStripProps {
  event: ProductionEventView;
  /** the unit and the asset (or "No asset recorded") */
  facts: EventIdentity['facts'];
  /** the history's review items (none while it loads) */
  reviewItems: readonly EventReviewItemView[];
  /** the newest revision of the history; null while it loads or for a reader without the History view */
  latestRevision: number | null;
  /** open the periods label on arrival (old `?tab=periods` links) */
  periodsOpen?: boolean;
}

/**
 * The event's one row of labels under the title (owner 13 Dec 2026; was the band and the state strip): unit, asset,
 * duration, coding, verification (stops), investigation, accounting, replaced, the periods it touches, the open source
 * conflicts and the newest revision — every one the same badge, wrapping on a phone.
 */
export function EventStrip({ event, facts, reviewItems, latestRevision, periodsOpen = false }: EventStripProps) {
  const open = reviewItems.filter((item) => item.state === 'open').length;
  const revision = revisionText(latestRevision);
  return (
    <div role="region" aria-label="Event state" className="flex flex-wrap items-center gap-2" data-testid="event-strip">
      <StatusBadge tone="neutral" icon={EntityIcon.unit} data-testid="event-unit">
        {facts[0]}
      </StatusBadge>
      <StatusBadge tone="neutral" icon={EntityIcon.asset} data-testid="event-asset">
        {facts[1]}
      </StatusBadge>
      <DurationBadge event={event} />
      <CodingBadge event={event} />
      <VerificationChip event={event} variant="strip" />
      <EventRcaChip rcaState={event.states.rca} caseId={null} />
      <AccountingStateChip event={event} />
      <ReplacedBadge event={event} />
      <PeriodsLabel event={event} defaultOpen={periodsOpen} />
      <ConflictsLink count={open} />
      {revision && (
        <StatusBadge tone="neutral" data-testid="event-revision">
          {revision}
        </StatusBadge>
      )}
    </div>
  );
}
