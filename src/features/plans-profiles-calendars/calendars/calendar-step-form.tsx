import { useState } from 'react';
import type { WeekStart } from '@/api/v2/types/administration';
import type { CalendarVersionView } from '@/api/v2/types/calendars';
import { Button } from '@/features/ux-kit/controls/button';
import { describeError } from '@/features/ux-kit/errors';
import { StepForm, useSteps, type FormStep, type StepOutcome } from '@/features/ux-kit/step-form';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { RefusalNotice } from '../components/refusal-notice';
import type { CalendarEditorState } from '../hooks/use-calendar-editor';
import type { Option } from '../components/native-select';
import { validateCalendarDraft } from '../model/calendar-draft';
import { CALENDAR_STEPS, calendarStepBlockedReason, calendarStepIndexOf } from '../model/calendar-form-steps';
import { refusalOf } from '../model/refusal';
import { CalendarStep, DaysStep, ShiftsStep } from './calendar-editor';
import { CalendarReviewStep } from './calendar-review-step';

const NOTHING_TO_SAVE = 'Nothing to save yet.';

export interface CalendarStepFormProps {
  editor: CalendarEditorState;
  /** the stored draft being edited, or null for a new version */
  version: CalendarVersionView | null;
  calendarName: string;
  /** the preview's first unit: the calendar's own unit, else none */
  previewUnitId?: string;
  plantZone: string;
  weekStart: WeekStart;
  unitOptions: Option[];
  /** Cancel: the version's page (edit) or the list as it was left (new) */
  onCancel: () => void;
  /** the success screen's way on after the save */
  onDone: (saved: CalendarVersionView) => void;
  doneLabel: string;
}

function stepsOf(props: CalendarStepFormProps): FormStep[] {
  const { editor, version, calendarName, plantZone, weekStart, unitOptions, previewUnitId } = props;
  const errors = validateCalendarDraft(editor.draft);
  const blocked = (key: (typeof CALENDAR_STEPS)[number]['key']) => calendarStepBlockedReason(key, errors);
  const contents = {
    calendar: <CalendarStep editor={editor} plantZone={plantZone} calendarName={calendarName} />,
    shifts: <ShiftsStep editor={editor} weekStart={weekStart} />,
    days: <DaysStep editor={editor} />,
    review: <CalendarReviewStep editor={editor} calendarName={calendarName} unitOptions={unitOptions} defaultUnitId={previewUnitId ?? version?.unitId ?? ''} plantZone={plantZone} weekStart={weekStart} />,
  };
  return CALENDAR_STEPS.map((step) => ({
    key: step.key,
    label: step.label,
    content: contents[step.key],
    blockedReason: blocked(step.key) ?? (step.key === 'review' && !editor.dirty ? NOTHING_TO_SAVE : null),
  }));
}

interface OutcomeInput {
  saved: CalendarVersionView | null;
  failure: unknown;
  calendarName: string;
  doneLabel: string;
  onDone: (saved: CalendarVersionView) => void;
  backToForm: () => void;
  timezone: string;
}

function outcomeOf({ saved, failure, calendarName, doneLabel, onDone, backToForm, timezone }: OutcomeInput): StepOutcome | null {
  if (saved) {
    return {
      kind: 'success',
      title: 'Calendar draft saved',
      detail: `${calendarName} · Version ${saved.version}`,
      actions: (
        <Button type="button" onClick={() => onDone(saved)} data-testid="calendar-saved-open">
          {doneLabel}
        </Button>
      ),
    };
  }
  if (failure === null || failure === undefined) return null;
  return {
    kind: 'error',
    title: 'The draft was not saved',
    detail: refusalOf(failure) ? <RefusalNotice error={failure} timezone={timezone} /> : describeError(failure).message,
    actions: (
      <Button type="button" onClick={backToForm} data-testid="calendar-refused-back">
        Back to the form
      </Button>
    ),
  };
}

/**
 * A new calendar version or a stored draft as a step form (owner 14 Dec 2026): Calendar · Shifts · Holidays & exclusions ·
 * Review (with the preview of the unsaved edits), then "Save draft"; the success screen, or the refusal with the way back
 * to the step of the refused field, input kept. Same checks and requests as the one-card editor.
 */
export function CalendarStepForm(props: CalendarStepFormProps) {
  const { editor, calendarName, onCancel, onDone, doneLabel } = props;
  const [saved, setSaved] = useState<CalendarVersionView | null>(null);
  const [refused, setRefused] = useState(false);
  const { confirmLeave } = useUnsavedChangesGuard(editor.edited && saved === null);
  const steps = stepsOf(props);
  const state = useSteps(steps.length);
  const save = async () => {
    const stored = await editor.save();
    if (stored) setSaved(stored);
    else setRefused(true);
  };
  const backToForm = () => {
    setRefused(false);
    state.goTo(Math.min(calendarStepIndexOf(Object.keys(editor.errors)) ?? state.current, state.reached));
  };
  const failure = refused ? editor.failure : null;
  return (
    <StepForm
      testId="calendar-editor"
      steps={steps}
      state={state}
      submitLabel="Save draft"
      onSubmit={() => void save()}
      submitting={editor.saving}
      onCancel={() => void confirmLeave().then((leave) => leave && onCancel())}
      outcome={outcomeOf({ saved, failure, calendarName, doneLabel, onDone, backToForm, timezone: props.plantZone })}
    />
  );
}
