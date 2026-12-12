import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useLinkEventToRca } from '@/api/v2/queries/rca-commands';
import type { EventEvidencePackageView } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { Section } from '@/features/ux-kit/page-layout';
import { CaseSearch } from '../link-dialog/case-search';
import { eventCaseProblem, eventCaseTitle, type EventCaseFacts } from '../model/event-case-prefill';
import { newCaseHelp } from '../model/new-case-help';
import { buildCreateBody, emptyCaseForm, type RcaCaseForm } from '../model/rca-form';
import { useRcaFormat } from '../use-rca-format';
import { LossLineFollowUpError } from './loss-line-follow-up-error';
import { NewCaseFields } from './new-case-form';
import { useLeaveTarget } from './use-leave-target';
import { useLossLineFollowUp } from './use-loss-line-follow-up';
import { TITLE_REQUIRED_REASON } from './use-new-case-guard';

type Mode = 'new' | 'existing';

const CHOOSE_REASON = 'Choose the investigation to link to.';

/** New or existing: the radios, named by their part (page 20 ruling 6). */
function ModeChoice({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
    <RadioGroup value={mode} onValueChange={(value) => onChange(value === 'existing' ? 'existing' : 'new')} className="flex flex-wrap gap-x-5 gap-y-2 sm:col-span-2" aria-label="New or existing">
      <div className="flex items-center gap-2">
        <RadioGroupItem id="mode-new" value="new" />
        <Label htmlFor="mode-new">Open a new investigation</Label>
      </div>
      <div className="flex items-center gap-2">
        <RadioGroupItem id="mode-existing" value="existing" />
        <Label htmlFor="mode-existing">Add to an existing investigation</Label>
      </div>
    </RadioGroup>
  );
}

function useLinkSubmit(eventId: string, evidence: EventEvidencePackageView | undefined, lossLineId: string | null) {
  const { timezone } = useRcaFormat();
  const link = useLinkEventToRca();
  const followUp = useLossLineFollowUp(lossLineId);
  const submit = async (input: { mode: Mode; form: RcaCaseForm; selected: string | null; reason: string }) => {
    const reason = input.reason.trim() || undefined;
    const body =
      input.mode === 'existing'
        ? { rcaId: input.selected ?? '', reason }
        : { create: { ...buildCreateBody(input.form, timezone), unitId: evidence?.event.unitId ?? input.form.unitId }, reason };
    const result = await link.submit({ eventId, body }).catch(() => null);
    if (result) await followUp.finish(result.rca.id);
  };
  return { submit, error: link.error, isPending: link.isPending || followUp.isPending, followUp };
}

/** Prefills the title and problem statement once from the event facts, unless the user typed already. */
function usePrefill(facts: EventCaseFacts | null, setForm: Dispatch<SetStateAction<RcaCaseForm>>) {
  const done = useRef(false);
  useEffect(() => {
    if (!facts || done.current) return;
    done.current = true;
    setForm((current) => ({
      ...current,
      title: current.title === '' ? eventCaseTitle(facts) : current.title,
      description: current.description === '' ? eventCaseProblem(facts) : current.description,
    }));
  }, [facts, setForm]);
}

export interface EventCaseFormProps {
  eventId: string;
  evidence: EventEvidencePackageView | undefined;
  facts: EventCaseFacts | null;
  initialMode: Mode;
  /** "Start RCA" from a loss line: linked to the case as well, after the event */
  lossLineId: string | null;
}

/** The form's state: the mode, the fields, the chosen investigation, the link note, the guard and Cancel's way back. */
function useEventCaseState({ eventId, evidence, facts, initialMode, lossLineId }: EventCaseFormProps) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [form, setForm] = useState<RcaCaseForm>(() => emptyCaseForm(null));
  const [selected, setSelected] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const link = useLinkSubmit(eventId, evidence, lossLineId);
  const leave = useLeaveTarget(`/events/${encodeURIComponent(eventId)}`, touched && !link.isPending);
  usePrefill(facts, setForm);
  const edit = (patch: Partial<RcaCaseForm>) => {
    setTouched(true);
    setForm((current) => ({ ...current, ...patch }));
  };
  const note = (text: string) => {
    setTouched(true);
    setReason(text);
  };
  const ready = mode === 'existing' ? selected !== null : form.title.trim() !== '';
  const notReady = ready ? null : mode === 'existing' ? CHOOSE_REASON : TITLE_REQUIRED_REASON;
  const submit = () => void link.submit({ mode, form, selected, reason });
  return { mode, setMode, form, edit, selected, setSelected, reason, note, link, leave, notReady, submit };
}

type EventCaseState = ReturnType<typeof useEventCaseState>;

/** Refusals, the loss-line follow-up, the buttons ("Linking…" while the request runs, ruling 7) and why the primary waits. */
function LinkFoot({ state }: { state: EventCaseState }) {
  const { link, mode, notReady } = state;
  return (
    <>
      {link.error ? <FriendlyErrorAlert error={link.error} /> : null}
      <LossLineFollowUpError error={link.followUp.error} caseId={link.followUp.unlinkedCaseId} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={notReady !== null || link.isPending} aria-describedby={notReady ? 'link-rca-reason' : undefined} onClick={state.submit} data-testid="link-rca-submit">
          {link.isPending ? 'Linking…' : mode === 'existing' ? 'Link to investigation' : 'Create investigation and link'}
        </Button>
        <Button type="button" variant="outline" onClick={() => void state.leave()}>
          Cancel
        </Button>
      </div>
      <DisabledReason id="link-rca-reason" reason={notReady} />
    </>
  );
}

/**
 * The Investigation card of `/rca/new?eventId=` (page 20 rulings 5–7): one framed card with one help, the parts New or
 * existing, then the new investigation's parts or Find the investigation, then Link note (optional), and the foot.
 */
export function EventCaseForm(props: EventCaseFormProps) {
  const state = useEventCaseState(props);
  const event = props.evidence?.event;
  return (
    <Section framed title="Investigation" help={newCaseHelp('event')}>
      <div className="space-y-4" data-testid="link-rca-form">
        <FormPart title="New or existing">
          <ModeChoice mode={state.mode} onChange={state.setMode} />
        </FormPart>
        {state.mode === 'new' ? (
          <NewCaseFields form={state.form} onChange={state.edit} unitLocked />
        ) : (
          <FormPart title="Find the investigation">
            {event ? (
              <CaseSearch
                context={{ assetId: event.assetId, reasonCodeId: props.evidence?.causeCodes.reasonCode?.id ?? null, from: event.start, to: event.end ?? event.start }}
                selectedId={state.selected}
                onSelect={state.setSelected}
              />
            ) : null}
          </FormPart>
        )}
        <FormPart title="Link note (optional)">
          <FormField id="link-reason" label="Why this link" className="sm:col-span-2">
            <Textarea id="link-reason" value={state.reason} maxLength={2000} onChange={(e) => state.note(e.target.value)} />
          </FormField>
        </FormPart>
        <LinkFoot state={state} />
      </div>
    </Section>
  );
}
