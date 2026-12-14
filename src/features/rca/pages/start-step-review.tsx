import type { ReactNode } from 'react';
import { useRcaCase } from '@/api/v2/queries/rca-cases';
import { dateToText } from '@/features/ux-kit/date-inputs/date-input-model';
import { GLOSSARY } from '@/features/ux-kit/labels/glossary';
import { RCA_CONSEQUENCE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { useCalendarPreference } from '@/lib/dates';
import type { EventCaseFacts } from '../model/event-case-prefill';
import { priorityLabel, statusLabel } from '../model/rca-labels';
import { useUnitNames } from '../use-unit-names';
import type { StartFormState } from './use-start-form';

const MUTED = 'text-muted-foreground';

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-3">
      <dt className={MUTED}>{term}</dt>
      <dd className="min-w-0 whitespace-pre-line break-words">{children}</dd>
    </div>
  );
}

const orNone = (text: string, none: string): ReactNode => (text.trim() ? text.trim() : <span className={MUTED}>{none}</span>);

/** The chosen existing investigation by its title and status (read from the server). */
function ChosenCase({ id }: { id: string | null }) {
  const chosen = useRcaCase(id);
  if (!id) return <span className={MUTED}>None chosen</span>;
  if (!chosen.data) return <span className={MUTED}>Loading…</span>;
  return <>{`${chosen.data.title} · ${statusLabel(chosen.data.status)}`}</>;
}

/** The new investigation's fields as they will be sent. */
function NewCaseFacts({ state, eventUnitId }: { state: StartFormState; eventUnitId: string | null }) {
  const { form } = state;
  const { unitName } = useUnitNames();
  const { calendar, digits } = useCalendarPreference();
  const unitId = eventUnitId ?? form.unitId;
  return (
    <>
      <Fact term="Title">{form.title.trim()}</Fact>
      <Fact term="Problem statement">{orNone(form.description, 'Not written')}</Fact>
      <Fact term="Unit">{unitId ? unitName(unitId) : GLOSSARY.wholePlant}</Fact>
      <Fact term="Consequence class">{form.consequenceClass ? (RCA_CONSEQUENCE_LABELS[form.consequenceClass] ?? form.consequenceClass) : 'Not classified'}</Fact>
      <Fact term="Priority">{priorityLabel(form.priority)}</Fact>
      <Fact term="Target close date">{form.targetCloseDate ? dateToText(form.targetCloseDate, calendar, digits) : <span className={MUTED}>Not set</span>}</Fact>
      <Fact term="Template">{form.templateId ? 'Chosen template' : 'No template'}</Fact>
    </>
  );
}

export interface ReviewStepProps {
  state: StartFormState;
  /** the investigated event; null on a standalone start */
  event: { facts: EventCaseFacts | null; unitId: string | null } | null;
  /** a loss line is linked after the save */
  withLossLine: boolean;
}

/** Step Review (owner P03 D10): what will be saved, one fact a row, before the primary button saves it. */
export function ReviewStep({ state, event, withLossLine }: ReviewStepProps) {
  const existing = event !== null && state.mode === 'existing';
  return (
    <dl className="space-y-2 text-sm" data-testid="start-review">
      {existing ? <Fact term="Investigation"><ChosenCase id={state.selected} /></Fact> : <NewCaseFacts state={state} eventUnitId={event?.unitId ?? null} />}
      {event && <Fact term="Event">{event.facts ? `${event.facts.kind} · ${event.facts.span}` : 'Loading…'}</Fact>}
      {event && <Fact term="Link note">{orNone(state.reason, 'None')}</Fact>}
      {withLossLine && <Fact term="Loss line">Linked after saving</Fact>}
    </dl>
  );
}
