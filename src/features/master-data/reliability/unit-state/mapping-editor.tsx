import { useState } from 'react';
import { FormPart } from '@/features/ux-kit/form-part';
import { useRecordUnitStateMapping, useUnitStateSignals } from '@/api/v2/queries/reliability-unit-state';
import type { UnitStateMappingView } from '@/api/v2/types/reliability';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { SaveFailureAlert, type SaveFeedback, type SaveResult } from '@/features/ux-kit/save-result';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { TextField } from '../../components/text-field';
import { bodyOf, draftErrors, draftOf, withoutRule, withRule, withRuleChange, type MappingDraft, type MappingErrors } from './mapping-editor-model';
import { AnalogFields } from './analog-fields';
import { StateRulesEditor } from './state-rules-editor';

interface FieldsProps {
  draft: MappingDraft;
  errors: MappingErrors;
  set: (change: Partial<MappingDraft>) => void;
}

function StalenessFields({ draft, errors, set }: FieldsProps) {
  return (
    <fieldset className="grid gap-3 sm:grid-cols-3">
      <legend className="sr-only">Staleness</legend>
      <TextField id="map-interval" label="Expected interval (s)" value={draft.expectedIntervalSeconds} onChange={(v) => set({ expectedIntervalSeconds: v })} error={errors.expectedIntervalSeconds} required />
      <TextField id="map-jitter" label="Known jitter (s)" value={draft.jitterSeconds} onChange={(v) => set({ jitterSeconds: v })} error={errors.jitterSeconds} />
      <TextField id="map-stale" label="Stale after (intervals)" value={draft.staleAfterIntervals} onChange={(v) => set({ staleAfterIntervals: v })} error={errors.staleAfterIntervals} hint="Starting value: 3 intervals + jitter" />
      <div className="flex items-center gap-2 sm:col-span-3">
        <input id="map-heartbeat" type="checkbox" className="h-4 w-4" checked={draft.isHeartbeat} aria-describedby="map-heartbeat-hint" onChange={(e) => set({ isHeartbeat: e.target.checked })} />
        <span className="space-y-0.5">
          <Label htmlFor="map-heartbeat">Heartbeat source</Label>
          <span id="map-heartbeat-hint" className="block text-xs text-muted-foreground">A quiet signal means lost communication. Off for exception-based sources.</span>
        </span>
      </div>
    </fieldset>
  );
}

function SignalField({ unitId, draft, errors, set }: FieldsProps & { unitId: string }) {
  const signals = useUnitStateSignals(unitId, draft.analog !== null);
  return (
    <div className="space-y-1.5">
      <Label htmlFor="map-signal">{draft.analog ? 'State or analog signal' : 'State signal'}</Label>
      <select id="map-signal" className={FORM_SELECT_CLASS} value={draft.signalId} onChange={(e) => set({ signalId: e.target.value })}>
        <option value="">{signals.isLoading ? 'Loading signals…' : 'Choose a state signal'}</option>
        {signals.items.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.sourceKey}) · version {s.version}</option>)}
      </select>
      {errors.signalId && <p className="text-sm text-destructive">{errors.signalId}</p>}
    </div>
  );
}

export interface MappingEditorProps {
  unitId: string;
  current: UnitStateMappingView | undefined;
  timezone: string;
  /** the page's save feedback: its result dialog outlives this editor, which the new version remounts */
  feedback: SaveFeedback;
  resultOf: (saved: UnitStateMappingView) => SaveResult;
  /** a version was recorded (the page closes the editor's side panel) */
  onSaved?: () => void;
  /** closes the side panel (the draft is dropped) */
  onCancel?: () => void;
}

/**
 * A new version of the unit's mapping, starting from the version in force; the previous one ends at "from".
 * After a save the editor starts again from the saved version (also when it takes effect later).
 */
export function MappingEditor({ unitId, current, timezone, feedback, resultOf, onSaved, onCancel }: MappingEditorProps) {
  const [draft, setDraft] = useState<MappingDraft>(() => draftOf(current));
  const [shown, setShown] = useState<MappingErrors>({});
  const record = useRecordUnitStateMapping();
  const set = (change: Partial<MappingDraft>) => setDraft((d) => ({ ...d, ...change }));
  const save = async () => {
    const errors = draftErrors(draft);
    setShown(errors);
    feedback.clearFailure();
    if (Object.keys(errors).length > 0) return;
    // a refusal stays in the red alert at the top, with the input kept
    const saved = await feedback.run(() => record.submit(bodyOf(unitId, draft)), resultOf).catch(() => null);
    if (!saved) return;
    setDraft(draftOf(saved));
    onSaved?.();
  };
  const fields = { draft, errors: shown, set };
  return (
    <form noValidate className="max-w-3xl space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <SaveFailureAlert error={feedback.failure} title="The mapping was not recorded" />
      {/* titled parts, 40 px controls (page 51 ruling 14) */}
      <FormPart title="Signal">
        <div className="sm:col-span-2">
          <SignalField unitId={unitId} {...fields} />
        </div>
      </FormPart>
      <FormPart title="Signal value → state" hint="A value not listed here counts as unknown time, never as running or stopped.">
        <div className="sm:col-span-2">
          <StateRulesEditor rules={draft.rules} error={shown.rules} onAdd={() => setDraft(withRule)} onRemove={(i) => setDraft((d) => withoutRule(d, i))} onChange={(i, c) => setDraft((d) => withRuleChange(d, i, c))} />
        </div>
      </FormPart>
      <FormPart title="Analog signal">
        <div className="sm:col-span-2">
          <AnalogFields analog={draft.analog} errors={shown.analog} onChange={(analog) => set({ analog })} />
        </div>
      </FormPart>
      <FormPart title="Staleness">
        <div className="sm:col-span-2">
          <StalenessFields {...fields} />
        </div>
      </FormPart>
      <FormPart title="When and why">
        <div className="space-y-1">
          <DateTimeInput label="Effective from" value={draft.effectiveFrom} timeZone={timezone} onChange={(v) => set({ effectiveFrom: v })} />
          <p className="text-xs text-muted-foreground">Empty: now</p>
        </div>
        <div className="sm:col-span-2">
          <TextField id="map-notes" label="Notes" value={draft.notes} onChange={(v) => set({ notes: v })} multiline maxLength={1000} />
        </div>
      </FormPart>
      <div className="flex justify-end gap-2">
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" disabled={record.isPending}>Record new version</Button>
      </div>
    </form>
  );
}
