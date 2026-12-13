import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { useAuth } from '@/contexts/AuthContext';
import { PageHeader } from '@/features/ux-kit/page-layout';
import { StepForm, type StepOutcome } from '@/features/ux-kit/step-form';
import { useDebouncedValue } from '@/features/ux-kit/use-debounced-value';
import { useEventForm } from '../hooks/use-event-form';
import { useEventFormLeave } from '../hooks/use-event-form-leave';
import { useEventFormSteps } from '../hooks/use-event-form-steps';
import { useEventFormSubmit, type SubmitOutcome } from '../hooks/use-event-form-submit';
import { usePlantFormat } from '../hooks/use-plant-format';
import { editTitleOf } from '../model/edit-title';
import { impactedInterval, validateEventForm, type EventFormValues } from '../model/event-form';
import { useEventHubEnv } from '../use-event-hub-env';
import { ConflictDialog } from './conflict-dialog';
import { EventFormActions } from './event-form-actions';
import { EventFormNotices } from './event-form-notices';
import { refusedOutcome, savedOutcome } from './event-form-outcome';
import { SourceBadge } from './source-override-banner';

export interface EventFormCardProps {
  event: ProductionEventView | null;
  defaultUnitId?: string;
  backTo: string;
  /** the page's title and its parent link (P01: the parent above the title) */
  title: string;
  parent: { to: string; label: string };
}

/** The typed interval once it stops changing (the impacted periods follow it). */
function useTypedInterval(values: EventFormValues, timezone: string) {
  const { intervalMode, startLocal, endLocal, durationMinutes } = values;
  const typed = useDebouncedValue(JSON.stringify({ intervalMode, startLocal, endLocal, durationMinutes }), 400);
  return impactedInterval(JSON.parse(typed) as Pick<EventFormValues, 'intervalMode' | 'startLocal' | 'endLocal' | 'durationMinutes'>, timezone);
}

function useFormCard({ event, defaultUnitId = '', backTo }: Pick<EventFormCardProps, 'event' | 'defaultUnitId' | 'backTo'>) {
  const env = useEventHubEnv();
  const navigate = useNavigate();
  // the edit replaced the event page in the history: leaving replaces it back, so Back still reaches the list
  const { state } = useLocation();
  const leave = (to: string) => navigate(to, { replace: true, state });
  const userId = useAuth().session?.user.id ?? 'anonymous';
  const form = useEventForm({ userId, tenantId: env.tenantId, event, timezone: env.timezone, defaults: { unitId: defaultUnitId } });
  const [saved, setSaved] = useState<ProductionEventView | null>(null);
  const save = useEventFormSubmit({ form, event, timezone: env.timezone, onSaved: setSaved });
  useEventFormLeave(form, save.pending || saved !== null);
  const interval = useTypedInterval(form.values, env.timezone);
  const discard = () => {
    form.discard();
    leave(backTo);
  };
  return { env, form, save, saved, interval, leave, discard, keepDraft: () => leave(backTo) };
}

type FormCard = ReturnType<typeof useFormCard>;

/** The result that replaces the steps: saved (where to go next) or refused (the reason and Back); null while editing. */
function useOutcome(card: FormCard, mode: 'create' | 'edit', onBack: () => void): StepOutcome | null {
  const { shortDateTime } = usePlantFormat();
  const { saved, save, leave, env } = card;
  if (saved) {
    const next = mode === 'create' ? `/events/new?unitId=${encodeURIComponent(saved.unitId)}` : '/events';
    const line = editTitleOf(saved, env.unitName, shortDateTime);
    return savedOutcome({ mode, line, onOpen: () => leave(`/events/${saved.id}`), onNext: () => leave(next) });
  }
  return save.refusal !== null ? refusedOutcome(save.refusal, onBack) : null;
}

/**
 * The event form as steps (owner 13 Dec 2026): the page header with the source badge and the page actions, the notices,
 * then Event · Time · Details · Reason · Review, Save on the last step, and the result in place of the steps. A refused
 * save shows the reason with Back to the first step with a message; the 412 review stays a dialog.
 */
export function EventFormCard({ title, parent, ...props }: EventFormCardProps) {
  const { event } = props;
  const mode = event ? 'edit' : 'create';
  const card = useFormCard(props);
  const { env, form, save, saved, interval } = card;
  const flow = useEventFormSteps({ form, event, interval, nothingToSave: save.nothingToSave });
  const [refusalShown, setRefusalShown] = useState(false);
  const after = (result: SubmitOutcome) => {
    if (result === 'failed') setRefusalShown(true);
    if (result === 'invalid') flow.goToFirstError(validateEventForm(form.values, mode, env.timezone));
  };
  const back = () => {
    setRefusalShown(false);
    flow.goToFirstError(form.errors);
  };
  const outcome = useOutcome(card, mode, back);
  const shown = saved || refusalShown ? outcome : null;
  return (
    <div className="space-y-6" data-testid="event-form">
      <PageHeader parent={parent} title={title} titleAside={<SourceBadge event={event} />} actions={saved ? undefined : <EventFormActions onKeepDraft={card.keepDraft} onDiscard={card.discard} />} />
      <div className="space-y-3">
        <EventFormNotices form={form} />
        <StepForm
          steps={flow.steps}
          state={flow.state}
          submitLabel={mode === 'create' ? 'Create event' : 'Save'}
          onSubmit={() => void save.submit().then(after)}
          submitting={save.pending}
          outcome={shown}
          testId="event-steps"
        />
      </div>
      {event && <ConflictDialog open={save.conflict} eventId={event.id} draft={form.draft} onApplyMine={(latest) => void save.retryOn(latest).then(after)} onDiscardMine={card.discard} onCancel={save.dismissConflict} />}
    </div>
  );
}
