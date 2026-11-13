import type { ReactNode } from 'react';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { StatusIcon } from '@/lib/icons';
import type { EventFormState } from '../hooks/use-event-form';
import { DraftOfferAlert } from './draft-offer-alert';

/** One info line at the top of the card (page 31 ruling 7): the info glyph and the words. */
export function InfoLine({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <div role="status" data-testid={testId} className="flex items-start gap-2 rounded-md border-l-[3px] border-status-info-fg bg-status-info-bg px-3 py-2 text-sm text-status-info-fg">
      <StatusIcon.info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/**
 * The form's notices at the top of the Details card, one line each (ruling 7): the restored draft (info), the draft offer
 * (info), and the event changed since the draft started (warning). The source rule is in the card head.
 */
export function EventFormNotices({ form }: { form: Pick<EventFormState, 'restored' | 'serverChanged' | 'offered' | 'resumeOffered' | 'dropOffered'> }) {
  return (
    <>
      {form.restored && <InfoLine testId="draft-restored">Unsaved changes restored from your last visit.</InfoLine>}
      <DraftOfferAlert form={form} />
      {form.serverChanged && (
        <WarningNote lead="This event changed since you started;" testId="server-changed">
          saving asks you to review the differences.
        </WarningNote>
      )}
    </>
  );
}
