import { Link, useLocation } from 'react-router-dom';
import type { EventReviewItemView, ProductionEventView } from '@/api/v2/types/events';
import { EventRcaChip } from '@/features/rca/components/event-rca-chip';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { revisionText } from '../model/event-header';
import { dimensionLabel, stateChips } from '../model/event-states';
import { AccountingStateChip } from './accounting-state-chip';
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

/** "Superseded" / "Retracted" (neutral) when so; a live event's end is in the band. */
function ReplacedBadge({ event }: { event: ProductionEventView }) {
  const chip = stateChips(event.states).find((entry) => entry.dimension === 'physical');
  if (!chip || chip.value === 'open' || chip.value === 'closed') return null;
  return (
    <StatusBadge tone="neutral" aria-label={`${dimensionLabel('physical')}: ${chip.label}`}>
      {chip.label}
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
  /** the history's review items (none while it loads) */
  reviewItems: readonly EventReviewItemView[];
  /** the newest revision of the history; null while it loads */
  latestRevision: number | null;
}

/**
 * Page 30 rulings 5, 7: the event's state facts, stated once under the band — coding, verification (stops),
 * investigation, accounting, replaced — the open source conflicts and the newest revision ("Revision 6"); pinned from
 * 640 px, wrapping below.
 */
export function EventStrip({ event, reviewItems, latestRevision }: EventStripProps) {
  const open = reviewItems.filter((item) => item.state === 'open').length;
  const revision = revisionText(latestRevision);
  return (
    <div role="region" aria-label="Event state" className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-4 py-2 sm:sticky sm:top-16 sm:z-20" data-testid="event-strip">
      <CodingBadge event={event} />
      <VerificationChip event={event} variant="strip" />
      <EventRcaChip rcaState={event.states.rca} caseId={null} />
      <AccountingStateChip event={event} />
      <ReplacedBadge event={event} />
      <ConflictsLink count={open} />
      {revision && (
        <span className="text-sm text-muted-foreground" data-testid="event-revision">
          {revision}
        </span>
      )}
    </div>
  );
}
