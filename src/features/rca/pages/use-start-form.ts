import { useEffect, useRef, useState } from 'react';
import { eventCaseProblem, eventCaseTitle, type EventCaseFacts } from '../model/event-case-prefill';
import { newCaseForm, type NewCaseForm } from '../model/rca-form';
import type { StartRcaContext } from '../model/start-rca';

export type StartMode = 'new' | 'existing';

/** What Start investigation holds while it is filled in (owner P03 D10): the choice, the fields, the case, the note. */
export interface StartFormState {
  mode: StartMode;
  setMode: (mode: StartMode) => void;
  form: NewCaseForm;
  edit: (patch: Partial<NewCaseForm>) => void;
  /** the existing investigation chosen to add the event to */
  selected: string | null;
  select: (id: string) => void;
  /** the optional link note (`reason` of the event link) */
  reason: string;
  note: (text: string) => void;
  /** something was typed or chosen: leaving asks first */
  dirty: boolean;
}

/** A standalone start: the title, statement and unit a "Start RCA" link carries (Pareto, bad actors). */
const prefilledForm = (start: StartRcaContext): NewCaseForm => ({
  ...newCaseForm(start.unitId ?? null),
  title: start.title ?? '',
  description: start.description ?? '',
});

/** Prefills the title and problem statement once from the event facts, unless the user typed already. */
function usePrefill(facts: EventCaseFacts | null, setForm: (update: (current: NewCaseForm) => NewCaseForm) => void) {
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

/**
 * The fields of Start investigation, as before the step form: a standalone start keeps the link's prefill, an event start
 * prefills the title and statement from the event once; either is dirty once the user changes anything.
 */
export function useStartForm(start: StartRcaContext, facts: EventCaseFacts | null, initialMode: StartMode): StartFormState {
  const [mode, setModeState] = useState<StartMode>(initialMode);
  const [form, setForm] = useState<NewCaseForm>(() => prefilledForm(start));
  const [selected, setSelected] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  usePrefill(start.eventId ? facts : null, setForm);
  const touch = <T>(apply: (value: T) => void) => (value: T) => {
    setTouched(true);
    apply(value);
  };
  return {
    mode,
    setMode: touch(setModeState),
    form,
    edit: touch((patch: Partial<NewCaseForm>) => setForm((current) => ({ ...current, ...patch }))),
    selected,
    select: touch(setSelected),
    reason,
    note: touch(setReason),
    dirty: touched,
  };
}
