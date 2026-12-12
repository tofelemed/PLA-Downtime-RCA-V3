import { useLocation, useNavigate } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/features/ux-kit/controls/button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { EVENT_MESSAGES } from '@/features/ux-kit/errors/messages-events';
import { Section } from '@/features/ux-kit/page-layout';
import { useDebouncedValue } from '@/features/ux-kit/use-debounced-value';
import { useEventForm } from '../hooks/use-event-form';
import { useEventFormLeave } from '../hooks/use-event-form-leave';
import { useEventFormSubmit } from '../hooks/use-event-form-submit';
import { impactedInterval, type EventFormValues } from '../model/event-form';
import { EVENT_FORM_FIELDS, eventFormHelp } from '../model/event-form-help';
import { useEventHubEnv } from '../use-event-hub-env';
import { ConflictDialog } from './conflict-dialog';
import { EventFormFields } from './event-form-fields';
import { EventFormNotices } from './event-form-notices';
import { ImpactedPeriodsPart } from './impacted-periods-preview';
import { SourceBadge, SourceLine } from './source-override-banner';

export interface EventFormCardProps {
  event: ProductionEventView | null;
  defaultUnitId?: string;
  backTo: string;
}

/** The typed interval once it stops changing (the impacted periods follow it). */
function useTypedInterval(values: EventFormValues, timezone: string) {
  const { intervalMode, startLocal, endLocal, durationMinutes } = values;
  const typed = useDebouncedValue(JSON.stringify({ intervalMode, startLocal, endLocal, durationMinutes }), 400);
  return impactedInterval(JSON.parse(typed) as Pick<EventFormValues, 'intervalMode' | 'startLocal' | 'endLocal' | 'durationMinutes'>, timezone);
}

function useFormCard({ event, defaultUnitId = '', backTo }: EventFormCardProps) {
  const env = useEventHubEnv();
  const navigate = useNavigate();
  // the edit replaced the event page in the history: leaving replaces it back, so Back still reaches the list
  const { state } = useLocation();
  const leave = (to: string) => navigate(to, { replace: true, state });
  const userId = useAuth().session?.user.id ?? 'anonymous';
  const form = useEventForm({ userId, tenantId: env.tenantId, event, timezone: env.timezone, defaults: { unitId: defaultUnitId } });
  const save = useEventFormSubmit({ form, event, timezone: env.timezone, onSaved: (saved) => leave(`/events/${saved.id}`) });
  useEventFormLeave(form, save.pending);
  const interval = useTypedInterval(form.values, env.timezone);
  const discard = () => {
    form.discard();
    leave(backTo);
  };
  return { env, form, save, interval, discard, keepDraft: () => leave(backTo) };
}

/** The foot (ruling 21): Save (primary), "Keep draft and close" (outline), Discard at the far end with its confirm. */
function FormFoot({ pending, onKeepDraft, onDiscard }: { pending: boolean; onKeepDraft: () => void; onDiscard: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t pt-4">
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save'}</Button>
      <Button type="button" variant="outline" onClick={onKeepDraft}>Keep draft and close</Button>
      <div className="ms-auto">
        <ConfirmDialog
          trigger={<Button type="button" variant="outline">Discard</Button>}
          title="Discard your changes?"
          description="The unsaved changes of this form are removed from this browser."
          confirmLabel="Discard changes"
          destructive
          onConfirm={onDiscard}
        />
      </div>
    </div>
  );
}

/** Save with nothing changed says so (ruling 20). */
function NothingToSave({ shown }: { shown: boolean }) {
  if (!shown) return null;
  return (
    <p role="status" className="text-sm text-muted-foreground" data-testid="nothing-to-save">
      Nothing has changed, so there is nothing to save. A reason for the change is saved only with a change.
    </p>
  );
}

/**
 * The event form as one report card "Details" (page 31 rulings 4–7, 19–21): the source badge and rule in the head, the
 * notices, the titled parts, the impacted periods, a refusal in the shared alert, "nothing to save", and the foot — Save,
 * "Keep draft and close", Discard at the far end. The 412 review stays a dialog.
 */
export function EventFormCard(props: EventFormCardProps) {
  const { event } = props;
  const { env, form, save, interval, discard, keepDraft } = useFormCard(props);
  const unitId = event?.unitId ?? form.values.unitId;
  const shown = interval ? { from: interval.from, to: interval.to ?? event?.asOf ?? null } : null;
  return (
    <Section framed title="Details" titleAside={<SourceBadge event={event} />} description={<SourceLine event={event} />} help={eventFormHelp({ zone: env.timezone })}>
      <form onSubmit={(e) => { e.preventDefault(); void save.submit(); }} className="space-y-4" noValidate>
        <EventFormNotices form={form} />
        <EventFormFields form={form} mode={event ? 'edit' : 'create'} event={event} />
        <ImpactedPeriodsPart unitId={unitId} interval={shown} />
        {save.refusal !== null && <FriendlyErrorAlert error={save.refusal} context={EVENT_MESSAGES} fields={EVENT_FORM_FIELDS} />}
        <NothingToSave shown={save.nothingToSave} />
        <FormFoot pending={save.pending} onKeepDraft={keepDraft} onDiscard={discard} />
        {event && <ConflictDialog open={save.conflict} eventId={event.id} draft={form.draft} onApplyMine={(latest) => void save.retryOn(latest)} onDiscardMine={discard} onCancel={save.dismissConflict} />}
      </form>
    </Section>
  );
}
