import { Link } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { Skeleton } from '@/components/ui/skeleton';
import { PageBand } from '@/features/ux-kit/band';
import { BandFacts, BandReadOnlyField } from '@/features/ux-kit/band/band-read-only-field';
import { DurationText } from '@/features/ux-kit/duration-text';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { useBackTarget } from '../hooks/use-back-target';
import type { EventIdentity } from '../model/event-identity';
import { isProductionLoss } from '../model/production-loss';
import { OngoingText } from './stop-list-cells';
import { ViewAccountingLink } from './view-accounting-button';

const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';

/** The band's main exit (page 30 ruling 3): outlined, named by where the event was opened from, back to its address. */
function MainExit() {
  const back = useBackTarget();
  return (
    <Link to={back.to} className={MAIN_EXIT} data-testid="event-band-exit">
      {back.label}
      <ExitGlyph />
    </Link>
  );
}

/** "1 h", "Ongoing 35 h 35 min" with the live glyph while open; a production loss day has no stop duration. */
function DurationFact({ event }: { event: ProductionEventView }) {
  if (isProductionLoss(event)) return null;
  if (event.isOpen) return <> · <OngoingText seconds={event.elapsedSeconds} /></>;
  return <> · <DurationText seconds={event.durationSeconds} /></>;
}

export interface EventPageBandProps {
  event: ProductionEventView | undefined;
  identity: EventIdentity | null;
  failed: boolean;
}

function BandBody({ event, identity, failed }: EventPageBandProps) {
  if (failed) return <BandReadOnlyField label="Event">Not available</BandReadOnlyField>;
  if (!event || !identity) {
    return (
      <div role="status" aria-label="Loading the event" className="flex items-center gap-3">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-3.5 w-40" />
      </div>
    );
  }
  return (
    <>
      <BandReadOnlyField label="Event" testId="event-band-field">
        {identity.field}
      </BandReadOnlyField>
      <BandFacts testId="event-band-facts">
        <span>
          {identity.facts[0]} · {identity.facts[1]}
          <DurationFact event={event} />
        </span>
      </BandFacts>
    </>
  );
}

/**
 * The event page's band (page 30 rulings 2–4): the event stated once in page 20's read-only field ("Stop · 17 Oct
 * 08:00–09:00") with unit · asset · duration, then at the far end "View accounting ↗" (when a period covers it) and the
 * main exit. Below 640 px one summary button reading the field.
 */
export function EventPageBand(props: EventPageBandProps) {
  const end = (
    <>
      {props.event && <ViewAccountingLink event={props.event} band />}
      <MainExit />
    </>
  );
  return (
    <PageBand label="Event" testId="event-band" summary={props.identity?.field} end={end}>
      <BandBody {...props} />
    </PageBand>
  );
}
