import { useState } from 'react';
import type { ProductionEventView } from '@/api/v2/types/events';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { CreateOrLinkInvestigation, InvestigationState, SimilarPastInvestigations } from './event-rca-panel';

export interface EventRcaDialogProps {
  event: ProductionEventView;
  /** the event in one line under the dialog title ("Stop · 17 Oct 08:00–09:00 · HDPE Extruder 1") */
  subtitle?: string;
}

/** The linked investigation (or the open recommendations, or why there is none) as the dialog's first part. */
function LinkedPart({ event }: { event: ProductionEventView }) {
  return (
    <section aria-labelledby="event-rca-linked-title" className="space-y-1">
      <h3 id="event-rca-linked-title" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Linked investigation
      </h3>
      <InvestigationState event={event} />
    </section>
  );
}

/**
 * The event page's "Investigation" (owner 13 Dec 2026, replaces the Investigation card): a primary button in the page
 * header opening a dialog with the linked investigation, the open recommendations and similar past investigations;
 * "Create or link investigation" is the foot's primary for RCA writers until the investigation is completed.
 */
export function EventRcaDialog({ event, subtitle }: EventRcaDialogProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const footer = (
    <>
      <Button type="button" variant="secondary" onClick={close}>
        Close
      </Button>
      <CreateOrLinkInvestigation event={event} size="default" />
    </>
  );
  return (
    <DialogShell
      open={open}
      onOpenChange={setOpen}
      size="md"
      title="Investigation"
      subtitle={subtitle}
      footer={footer}
      testId="event-rca-panel"
      trigger={
        <Button type="button" data-testid="event-rca-open">
          Investigation
        </Button>
      }
    >
      <div className="space-y-5">
        <LinkedPart event={event} />
        <SimilarPastInvestigations eventId={event.id} />
      </div>
    </DialogShell>
  );
}
