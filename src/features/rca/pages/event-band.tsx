import type { EventEvidencePackageView } from '@/api/v2/types/rca';
import { Skeleton } from '@/components/ui/skeleton';
import { PageBand } from '@/features/ux-kit/band';
import { DurationText } from '@/features/ux-kit/duration-text';
import type { EventCaseFacts } from '../model/event-case-prefill';

/**
 * The design system's read-only field at the band's 36 px height (skill §8, D2-2), as the period forms' band; below
 * 640 px a long span ("Production loss · 29 Oct 00:00 – 30 Oct 00:00") wraps inside it instead of widening the page.
 */
const READ_ONLY =
  'inline-flex min-h-9 min-w-[9rem] max-w-full items-center rounded-md border border-border-subtle bg-surface-raised px-3 py-1 text-sm font-medium sm:whitespace-nowrap';
const FACTS = 'inline-flex min-h-9 items-center text-sm text-muted-foreground';

export interface EventBandProps {
  /** the evidence package query of the event */
  evidence: { data?: EventEvidencePackageView; isError: boolean };
  /** the event as display text; null until the package and the names are loaded */
  facts: EventCaseFacts | null;
}

/** "2 h 45 min", "Ongoing" while the event is open, or "Duration not recorded". */
function Duration({ event }: { event: EventEvidencePackageView['event'] }) {
  if (event.durationSeconds !== null && event.durationSeconds !== undefined) return <DurationText seconds={event.durationSeconds} />;
  return <>{event.end ? 'Duration not recorded' : 'Ongoing'}</>;
}

function Loading() {
  return (
    <div role="status" aria-label="Loading the event" className="flex items-center gap-3">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-3.5 w-40" />
    </div>
  );
}

function Failed() {
  return (
    <>
      <span role="textbox" aria-readonly="true" aria-label="Event" tabIndex={0} className={READ_ONLY}>
        Not available
      </span>
      <span className={FACTS}>The event could not be loaded; see the evidence package.</span>
    </>
  );
}

/**
 * The event being investigated, stated once (page 20 rulings 2, 8, 19): its kind and short plant times in a read-only
 * field ("Stop · 17 Oct 08:00–10:45"), then unit · asset · duration. The reason is not repeated: the evidence package's
 * Cause states it. No exit: while the form is shown, Cancel is the one way back (ruling 3).
 */
export function EventBand({ evidence, facts }: EventBandProps) {
  const event = evidence.data?.event;
  const label = facts ? `${facts.kind} being investigated` : 'Event being investigated';
  return (
    <PageBand label={label} testId="event-header-card">
      {evidence.isError ? (
        <Failed />
      ) : !event || !facts ? (
        <Loading />
      ) : (
        <>
          <span role="textbox" aria-readonly="true" aria-label="Event" tabIndex={0} className={READ_ONLY} data-testid="event-header-time">
            {facts.kind} · {facts.span}
          </span>
          <span className={FACTS} data-testid="event-facts">
            <span>
              {facts.unitName} · {facts.assetName ?? 'No asset recorded'} · <Duration event={event} />
            </span>
          </span>
        </>
      )}
    </PageBand>
  );
}
