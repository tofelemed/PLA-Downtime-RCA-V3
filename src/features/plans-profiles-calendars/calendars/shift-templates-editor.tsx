import type { WeekStart } from '@/api/v2/types/administration';
import { useId } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { TimeInput } from '@/features/ux-kit/date-inputs';
import { cn } from '@/lib/utils';
import { FormField } from '../components/form-field';
import type { TemplateRow } from '../model/calendar-draft';
import { dayToggles, daysListOf, daysTextOf, EVERY_DAY } from '../model/calendar-days';
import type { FieldErrors } from '../model/profile-form';

export interface ShiftTemplatesEditorProps {
  rows: TemplateRow[];
  errors: FieldErrors;
  /** the plant week start: the day toggles follow it (ruling 19) */
  weekStart: WeekStart;
  onChange: (rows: TemplateRow[]) => void;
}

const TOGGLE = 'h-10 min-w-[3rem] rounded-md border border-border-strong px-2 text-sm';
const TOGGLE_ON = 'bg-surface-selected font-semibold text-action-primary';

interface DaysFieldProps {
  index: number;
  days: string;
  weekStart: WeekStart;
  error?: string;
  onChange: (days: string) => void;
}

/**
 * "Every day" (on when nothing is stored) and, when it is off, seven day toggles in the plant week order (ruling 19). The
 * draft keeps the stored ISO weekdays as text; "Every day" stores no list, as an empty field did.
 */
function DaysField({ index, days, weekStart, error, onChange }: DaysFieldProps) {
  const everyId = useId();
  const everyDay = days === '';
  const chosen = new Set(daysListOf(days));
  const toggle = (iso: number) => onChange(daysTextOf(chosen.has(iso) ? [...chosen].filter((d) => d !== iso) : [...chosen, iso]));
  return (
    <div className="space-y-2 sm:col-span-3" role="group" aria-label={`Days of shift ${index + 1}`}>
      <div className="flex items-center gap-2">
        <Checkbox id={everyId} checked={everyDay} onCheckedChange={(on) => onChange(on === true ? '' : daysTextOf([]))} />
        <Label htmlFor={everyId}>{EVERY_DAY}</Label>
      </div>
      {!everyDay && (
        <div className="flex flex-wrap gap-1.5">
          {dayToggles(weekStart).map((day) => (
            <button key={day.iso} type="button" aria-pressed={chosen.has(day.iso)} className={cn(TOGGLE, chosen.has(day.iso) && TOGGLE_ON)} onClick={() => toggle(day.iso)}>
              {day.short}
            </button>
          ))}
        </div>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

/** "Next day" under an end at or before its start, "Next day (24 h)" when they are equal (the server's crossing rule). */
const crossingHint = (row: TemplateRow) => {
  if (!row.endLocal || !row.startLocal || row.endLocal > row.startLocal) return undefined;
  return row.endLocal === row.startLocal ? 'Next day (24 h)' : 'Next day';
};

interface ShiftRowProps {
  row: TemplateRow;
  index: number;
  errors: FieldErrors;
  weekStart: WeekStart;
  onRow: (patch: Partial<TemplateRow>) => void;
  onRemove: () => void;
}

function ShiftRow({ row, index, errors, weekStart, onRow, onRemove }: ShiftRowProps) {
  const at = (field: string) => errors[`shiftTemplates.${index}.${field}`];
  const n = index + 1;
  return (
    <div className="space-y-2 border-t pt-3 first:border-t-0 first:pt-0" data-testid="shift-template-row">
      <div className="grid items-start gap-3 sm:grid-cols-3">
        <FormField id={`shift-${index}-name`} label="Name" required error={at('name')}>
          <Input id={`shift-${index}-name`} aria-label={`Name of shift ${n}`} value={row.name} onChange={(e) => onRow({ name: e.target.value })} />
        </FormField>
        <FormField id={`shift-${index}-start`} label="Start" required error={at('startLocal')}>
          <TimeInput id={`shift-${index}-start`} ariaLabel={`Start of shift ${n}`} value={row.startLocal} onChange={(startLocal) => onRow({ startLocal })} />
        </FormField>
        <FormField id={`shift-${index}-end`} label="End" required hint={crossingHint(row)} error={at('endLocal')}>
          <TimeInput id={`shift-${index}-end`} ariaLabel={`End of shift ${n}`} value={row.endLocal} onChange={(endLocal) => onRow({ endLocal })} />
        </FormField>
        <DaysField index={index} days={row.days} weekStart={weekStart} error={at('daysOfWeek')} onChange={(days) => onRow({ days })} />
      </div>
      <Button type="button" variant="ghost" onClick={onRemove}>
        Remove shift {n}
      </Button>
    </div>
  );
}

/** The Shifts part of a draft (ruling 18): per shift Name · Start · End · Days, a remove button, then "Add shift". */
export function ShiftTemplatesEditor({ rows, errors, weekStart, onChange }: ShiftTemplatesEditorProps) {
  const update = (index: number, patch: Partial<TemplateRow>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  return (
    <div className="space-y-3 sm:col-span-2" data-testid="shift-templates">
      {errors.shiftTemplates && <p className="text-xs text-destructive">{errors.shiftTemplates}</p>}
      {rows.map((row, index) => (
        <ShiftRow key={index} row={row} index={index} errors={errors} weekStart={weekStart} onRow={(patch) => update(index, patch)} onRemove={() => onChange(rows.filter((_, i) => i !== index))} />
      ))}
      <Button type="button" variant="outline" onClick={() => onChange([...rows, { name: '', startLocal: '', endLocal: '', days: '' }])}>
        Add shift
      </Button>
    </div>
  );
}
