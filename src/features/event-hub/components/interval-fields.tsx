import type { ProductionEventView } from '@/api/v2/types/events';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { DurationText } from '@/features/ux-kit/duration-text';
import { FormField } from '@/features/ux-kit/form-field';
import { usePlantFormat } from '../hooks/use-plant-format';
import { DURATION_INPUT_HINT } from '../model/duration-input';
import { endBeforeStartError, type IntervalMode } from '../model/event-form';
import { useEventHubEnv } from '../use-event-hub-env';
import type { EventFormState } from '../hooks/use-event-form';
import { FormFacts } from './form-facts';
import { PlantTimeField } from './plant-time-field';
import { FIELD_WIDTH } from './field-width';

export interface IntervalFieldsProps {
  form: Pick<EventFormState, 'values' | 'errors' | 'setField'>;
  mode: 'create' | 'edit';
  /** edit: the stored event, whose server-computed duration is shown read-only */
  event?: ProductionEventView | null;
  /** E-5: the source that owns the interval (start, end, duration read only); null = editable */
  sourceName?: string | null;
}

/** The stored duration's value: "1 h", or "Ongoing 45 min" for a running stop. */
function StoredDuration({ event }: { event: ProductionEventView }) {
  if (!event.isOpen) return <DurationText seconds={event.durationSeconds} />;
  return (
    <>
      Ongoing <DurationText seconds={event.elapsedSeconds} />
    </>
  );
}

/** E-4: the duration stored now, read only, after start and end of an edited stop without a source (page 31 ruling 9). */
function ServerDuration({ event }: { event: ProductionEventView }) {
  return (
    <div className="basis-full">
      <FormFacts items={[{ term: 'Stored duration', value: <StoredDuration event={event} />, testId: 'server-duration' }]} />
    </div>
  );
}

/**
 * E-5: the interval of a source event — changes to start, end and duration are refused (409 SOURCE_OWNED), so they are
 * labels in the short plant form: Start, End, Stored duration (owner 13 Dec 2026); why, on the hover.
 */
function SourceInterval({ event, sourceName }: { event: ProductionEventView; sourceName: string }) {
  const { shortDateTime } = usePlantFormat();
  const items = [
    { term: 'Start', value: shortDateTime(event.startTime), testId: 'source-interval-start' },
    { term: 'End', value: event.endTime ? shortDateTime(event.endTime) : 'Ongoing' },
    { term: 'Stored duration', value: <StoredDuration event={event} />, testId: 'server-duration' },
  ];
  return <FormFacts items={items} testId="source-interval" title={`From ${sourceName}: correct start, end and duration in the source system`} />;
}

function IntervalModeChoice({ value, onChange }: { value: IntervalMode; onChange: (next: IntervalMode) => void }) {
  return (
    <fieldset className="basis-full space-y-2" data-testid="interval-mode">
      <legend className="text-sm font-medium leading-none">End given as</legend>
      <RadioGroup value={value} onValueChange={(next) => onChange(next === 'duration' ? 'duration' : 'end')} className="flex gap-4">
        <div className="flex items-center gap-2">
          <RadioGroupItem id="interval-end" value="end" data-testid="interval-mode-end" />
          <Label htmlFor="interval-end" className="font-normal">End time</Label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem id="interval-duration" value="duration" data-testid="interval-mode-duration" />
          <Label htmlFor="interval-duration" className="font-normal">Duration</Label>
        </div>
      </RadioGroup>
    </fieldset>
  );
}

/** QA audit F3: an end at or before the start is said at the End field while typing, not only on Save. */
function withEndOrder(form: IntervalFieldsProps['form'], timezone: string): IntervalFieldsProps['form'] {
  const order = endBeforeStartError(form.values, timezone);
  return order && !form.errors.endLocal ? { ...form, errors: { ...form.errors, endLocal: order } } : form;
}

/**
 * Start, and the end given **either** as an end time **or** as a duration from the start (E-4): an
 * explicit choice, so typing a duration never clears an end behind the user's back. Durations read
 * "2h 30m", "2:30" or minutes; the server derives and stores the duration.
 */
export function IntervalFields({ form, mode, event, sourceName = null }: IntervalFieldsProps) {
  const { values, errors, setField } = form;
  const { timezone } = useEventHubEnv();
  if (mode === 'edit' && event && sourceName) return <SourceInterval event={event} sourceName={sourceName} />;
  return (
    <>
      <PlantTimeField field="startLocal" label="Start" form={form} withNow={mode === 'create'} required />
      <IntervalModeChoice value={values.intervalMode} onChange={(next) => setField('intervalMode', next)} />
      {values.intervalMode === 'duration' ? (
        <FormField
          id="durationMinutes"
          label="Duration"
          error={errors.durationMinutes}
          errorTestId="error-durationMinutes"
          required
          className={FIELD_WIDTH.short}
        >
          <Input id="durationMinutes" value={values.durationMinutes} placeholder="2h 30m" title={DURATION_INPUT_HINT} onChange={(e) => setField('durationMinutes', e.target.value)} />
        </FormField>
      ) : (
        <PlantTimeField field="endLocal" label="End (empty = still ongoing)" form={withEndOrder(form, timezone)} nowSlot={mode === 'create'} />
      )}
      {mode === 'edit' && event && <ServerDuration event={event} />}
    </>
  );
}
