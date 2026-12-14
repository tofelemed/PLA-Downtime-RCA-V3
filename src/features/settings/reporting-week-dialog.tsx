import { useId, useState } from 'react';
import { FormField } from '@/features/admin/shared/form-field';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { StatusIcon } from '@/lib/icons';
import { useReportingWeekSave, type ReportingWeekChanges } from './use-reporting-week-save';
import { isWeekStart, NO_CHANGE_REASON, WEEK_START_CHOICES } from './week-start-choices';
import { weekendError } from './weekend-days';
import { WeekendDaysField } from './weekend-days-field';

/** The former card help, now the fields' hover lines (owner 14 Dec 2026: no hints under fields, "?" only for rules). */
const WEEK_START_HOVER = "Weekly trends and reports group the plant's days from this weekday on. A week from Monday keeps its ISO week name; any other is named by its first day.";
const WEEKEND_HOVER = 'Month close does not count these days as working days; a change moves the close deadlines of months not yet closed. At least one working day stays.';

export interface ReportingWeekValue {
  weekStart: string;
  weekendDays: readonly number[];
}

const sameDays = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((day) => b.includes(day));

/** Only what differs from the saved week. */
function changesOf(saved: ReportingWeekValue, draft: ReportingWeekValue): ReportingWeekChanges {
  return {
    ...(draft.weekStart !== saved.weekStart ? { weekStart: draft.weekStart } : {}),
    ...(sameDays(draft.weekendDays, saved.weekendDays) ? {} : { weekendDays: [...draft.weekendDays] }),
  };
}

interface FieldsProps {
  draft: ReportingWeekValue;
  set: (patch: Partial<ReportingWeekValue>) => void;
  busy: boolean;
}

function WeekFields({ draft, set, busy }: FieldsProps) {
  const id = useId();
  return (
    <>
      <div title={WEEK_START_HOVER}>
        <FormField htmlFor={id} label="First day of the week" required>
          <Select value={draft.weekStart} disabled={busy} onValueChange={(value) => isWeekStart(value) && set({ weekStart: value })}>
            <SelectTrigger id={id} className="w-40"><SelectValue placeholder="Choose a day" /></SelectTrigger>
            <SelectContent>{WEEK_START_CHOICES.map((choice) => <SelectItem key={choice.value} value={choice.value}>{choice.label}</SelectItem>)}</SelectContent>
          </Select>
        </FormField>
      </div>
      <div title={WEEKEND_HOVER}>
        <WeekendDaysField value={draft.weekendDays} onChange={(weekendDays) => set({ weekendDays })} disabled={busy} />
      </div>
    </>
  );
}

/** Why Save is closed: nothing changed, or no working day is left; null when it may save. */
function blockedOf(changes: ReportingWeekChanges, draft: ReportingWeekValue): string | null {
  if (Object.keys(changes).length === 0) return NO_CHANGE_REASON;
  return weekendError(draft.weekendDays);
}

/**
 * Edit the plant's reporting week (DT-10, Task 1.6): the first day of the week and the weekend days, the fields of the
 * New plant form. Save sends only what changed, by the same calls as before; seven weekend days stay refused.
 */
export function ReportingWeekDialog({ saved, onClose }: { saved: ReportingWeekValue; onClose: () => void }) {
  const [draft, setDraft] = useState<ReportingWeekValue>({ weekStart: saved.weekStart, weekendDays: [...saved.weekendDays] });
  const save = useReportingWeekSave(onClose);
  const reasonId = useId();
  const changes = changesOf(saved, draft);
  const blocked = blockedOf(changes, draft);
  const busy = save.pending;
  const footer = (
    <>
      <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
      <Button type="button" onClick={() => void save.submit(changes)} disabled={Boolean(blocked) || busy} aria-describedby={blocked ? reasonId : undefined} aria-busy={busy || undefined} data-testid="save-reporting-week">
        {busy && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
        {busy ? 'Saving…' : 'Save'}
      </Button>
      <DisabledReason id={reasonId} reason={blocked} />
    </>
  );
  return (
    <DialogShell open onOpenChange={(open) => !open && !busy && onClose()} title="Reporting week" footer={footer} testId="reporting-week-dialog">
      <div className="flex flex-col gap-4">
        <WeekFields draft={draft} set={(patch) => setDraft((current) => ({ ...current, ...patch }))} busy={busy} />
        {save.error ? <FriendlyErrorAlert error={save.error} /> : null}
      </div>
    </DialogShell>
  );
}
