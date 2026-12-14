import { useState, type FormEvent } from 'react';
import { useRequestCadence } from '@/api/v2/queries/unit-cadence';
import type { CreateUnitCadenceBody, PeriodGrain } from '@/api/v2/types/unit-cadence';
import { Button } from '@/features/ux-kit/controls/button';
import { Textarea } from '@/components/ui/textarea';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { CommandError } from '@/features/event-hub/components/command-error';
import { NativeSelect } from '@/features/plans-profiles-calendars/components/native-select';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { FormField } from '@/features/ux-kit/form-field';

export interface CadenceUnit {
  id: string;
  name: string;
}

interface Draft {
  unitId: string;
  fromDate: string;
  grain: PeriodGrain;
  untilDate: string;
  reason: string;
}

const GRAINS = [
  { value: 'shift', label: 'Per shift' },
  { value: 'day', label: 'Per day' },
] as const;

/** Exactly the server DTO's keys: the until date only when given (the ValidationPipe refuses any other key). */
function bodyOf(draft: Draft): CreateUnitCadenceBody {
  const body: CreateUnitCadenceBody = { unitId: draft.unitId, fromDate: draft.fromDate, grain: draft.grain, reason: draft.reason.trim() };
  return draft.untilDate ? { ...body, untilDate: draft.untilDate } : body;
}

const ready = (draft: Draft) => Boolean(draft.unitId && draft.fromDate && draft.reason.trim());

/** The request's fields, sized to their content; the server's refusal at the top. */
function CadenceRequestForm({ units, onDone }: { units: readonly CadenceUnit[]; onDone: () => void }) {
  const request = useRequestCadence();
  const [draft, setDraft] = useState<Draft>({ unitId: units[0]?.id ?? '', fromDate: '', grain: 'day', untilDate: '', reason: '' });
  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready(draft)) return;
    void request.submit(bodyOf(draft)).then(onDone, () => undefined);
  };
  return (
    <form className="space-y-3" onSubmit={submit} data-testid="cadence-request-form">
      <CommandError error={request.error} />
      <FormField id="cadence-unit" label="Unit" required className="max-w-xs">
        <NativeSelect id="cadence-unit" size="form" value={draft.unitId} options={units.map((unit) => ({ value: unit.id, label: unit.name }))} onChange={(unitId) => set({ unitId })} />
      </FormField>
      <div className="grid gap-3 sm:grid-cols-3">
        <DateInput id="cadence-from" label="From date" required value={draft.fromDate} onChange={(fromDate) => set({ fromDate })} />
        <FormField id="cadence-grain" label="Accounted" required>
          <NativeSelect id="cadence-grain" size="form" value={draft.grain} options={GRAINS} onChange={(grain) => set({ grain: grain as PeriodGrain })} />
        </FormField>
        <DateInput id="cadence-until" label="Until date (optional)" value={draft.untilDate} min={draft.fromDate || undefined} onChange={(untilDate) => set({ untilDate })} />
      </div>
      <FormField id="cadence-reason" label="Reason" required>
        <Textarea id="cadence-reason" rows={2} value={draft.reason} maxLength={500} onChange={(event) => set({ reason: event.target.value })} />
      </FormField>
      <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!ready(draft) || request.isPending}>
          Send for approval
        </Button>
      </div>
    </form>
  );
}

/**
 * "Change PLA cadence" (P4 4.10b; owner 14 Dec 2026: a compact dialog): a loss accounting writer asks for a unit to be
 * accounted per shift or per day from a date, until a date if given (exclusive); another approver decides it on the card.
 * Every rule is the server's; the body and its checks are unchanged.
 */
export function CadenceRequestDialog({ units, onClose }: { units: readonly CadenceUnit[]; onClose: () => void }) {
  return (
    <DialogShell open onOpenChange={(next) => !next && onClose()} size="md" title="Change PLA cadence" testId="cadence-request-dialog">
      <CadenceRequestForm units={units} onDone={onClose} />
    </DialogShell>
  );
}
