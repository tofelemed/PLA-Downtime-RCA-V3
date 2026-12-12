import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { HOLIDAY_TREATMENTS, type Holiday, type HolidayTreatment, type WorkingInterval } from '@/api/v2/types/calendars';
import { DateInput, TimeInput } from '@/features/ux-kit/date-inputs';
import { HOLIDAY_TREATMENT_LABELS } from '@/features/ux-kit/labels';
import { NativeSelect } from '../components/native-select';
import type { FieldErrors } from '../model/profile-form';

export interface HolidaysEditorProps {
  rows: Holiday[];
  errors: FieldErrors;
  /** a stored published version opens as read-only cards (page 52 ruling 16); kept for the editor's own tests */
  readOnly?: boolean;
  onChange: (rows: Holiday[]) => void;
}

const TREATMENTS = HOLIDAY_TREATMENTS.map((value) => ({ value, label: HOLIDAY_TREATMENT_LABELS[value] }));

interface WorkingWindowRowProps {
  /** zero-based holiday and window positions */
  at: { holiday: number; window: number };
  value: WorkingInterval;
  readOnly: boolean;
  onChange: (patch: Partial<WorkingInterval>) => void;
  onRemove: () => void;
}

/** One working window of a reduced-hours holiday: start and end on the 24-hour clock (X25), in calendar local time. */
function WorkingWindowRow({ at, value, readOnly, onChange, onRemove }: WorkingWindowRowProps) {
  const name = (part: 'start' | 'end') => `Holiday ${at.holiday + 1} working ${part} ${at.window + 1}`;
  const id = (part: 'start' | 'end') => `holiday-${at.holiday}-${part}-${at.window}`;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label htmlFor={id('start')}>Working start</label>
      <TimeInput id={id('start')} ariaLabel={name('start')} value={value.startLocal} disabled={readOnly} onChange={(startLocal) => onChange({ startLocal })} />
      <label htmlFor={id('end')}>Working end</label>
      <TimeInput id={id('end')} ariaLabel={name('end')} value={value.endLocal} disabled={readOnly} onChange={(endLocal) => onChange({ endLocal })} />
      {!readOnly && <Button type="button" variant="ghost" onClick={onRemove}>Remove window</Button>}
    </div>
  );
}

/**
 * The Holidays part of a draft (page 52 ruling 18): per production day Date · Name · Treatment · Remove at 40 px. "No
 * production" takes the day out of scheduled time; "Reduced hours" keeps only its working windows, listed under it
 * below a rule.
 */
export function HolidaysEditor({ rows, errors, readOnly = false, onChange }: HolidaysEditorProps) {
  const update = (index: number, patch: Partial<Holiday>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  return (
    <div className="space-y-3 sm:col-span-2" data-testid="holidays">
      {rows.length === 0 && <p className="text-sm text-muted-foreground">No holidays.</p>}
      {rows.map((row, index) => (
        <div key={index} className="space-y-2">
          <div className="grid items-start gap-2 sm:grid-cols-[11rem_minmax(0,1fr)_11rem_auto]">
            <DateInput label={`Date of holiday ${index + 1}`} hideLabel value={row.date} disabled={readOnly} onChange={(date) => update(index, { date })} />
            <Input aria-label={`Name of holiday ${index + 1}`} value={row.name} disabled={readOnly} onChange={(e) => update(index, { name: e.target.value })} />
            <NativeSelect size="form" id={`holiday-${index}-treatment`} ariaLabel={`Treatment of holiday ${index + 1}`} value={row.treatment} options={TREATMENTS} disabled={readOnly} onChange={(v) => update(index, { treatment: v as HolidayTreatment })} />
            {!readOnly && (
              <Button type="button" variant="ghost" onClick={() => onChange(rows.filter((_, i) => i !== index))}>
                Remove
              </Button>
            )}
          </div>
          {row.treatment === 'reduced' && <div className="space-y-2 border-t pt-2 sm:ms-4">
            <p className="text-xs text-muted-foreground">Working windows on this production day, on the calendar’s clock; time outside them leaves the schedule. An end at or before its start is on the next day.</p>
            {(row.workingIntervals ?? []).map((window, wi) => (
              <WorkingWindowRow
                key={wi}
                at={{ holiday: index, window: wi }}
                value={window}
                readOnly={readOnly}
                onChange={(patch) => update(index, { workingIntervals: row.workingIntervals?.map((w, j) => (j === wi ? { ...w, ...patch } : w)) })}
                onRemove={() => update(index, { workingIntervals: row.workingIntervals?.filter((_, j) => j !== wi) })}
              />
            ))}
            {!readOnly && <Button type="button" variant="outline" onClick={() => update(index, { workingIntervals: [...(row.workingIntervals ?? []), { startLocal: '', endLocal: '' }] })}>Add working window</Button>}
            {errors[`holidays.${index}.workingIntervals`] && <p className="text-xs text-destructive">{errors[`holidays.${index}.workingIntervals`]}</p>}
          </div>}
          {[errors[`holidays.${index}.date`], errors[`holidays.${index}.name`]].filter(Boolean).map((message) => (
            <p key={message} className="text-xs text-destructive">
              {message}
            </p>
          ))}
        </div>
      ))}
      {!readOnly && (
        <Button type="button" variant="outline" onClick={() => onChange([...rows, { date: '', name: '', treatment: 'excluded' }])}>
          Add holiday
        </Button>
      )}
    </div>
  );
}
