import { Button } from '@/features/ux-kit/controls/button';
import { StatusIcon } from '@/lib/icons';
import type { EventFormState } from '../hooks/use-event-form';
import { useEventHubEnv } from '../use-event-hub-env';

/**
 * E-9: a recent unsaved new event of another unit than the page was opened for — resume it or start new; one info line
 * at the top of the Details card (page 31 ruling 7, wording kept).
 */
export function DraftOfferAlert({ form }: { form: Pick<EventFormState, 'offered' | 'resumeOffered' | 'dropOffered'> }) {
  const env = useEventHubEnv();
  if (!form.offered) return null;
  return (
    <div role="status" data-testid="draft-offer" className="flex flex-wrap items-start gap-2 rounded-md border-l-[3px] border-status-info-fg bg-status-info-bg px-3 py-2 text-sm text-status-info-fg">
      <StatusIcon.info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="min-w-0 flex-1 basis-60">You have an unsaved new event for {env.unitName(form.offered.values.unitId)}. Resume that draft or start a new event?</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={form.resumeOffered} data-testid="draft-resume">
          Resume draft
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={form.dropOffered} data-testid="draft-start-new">
          Start new
        </Button>
      </div>
    </div>
  );
}
