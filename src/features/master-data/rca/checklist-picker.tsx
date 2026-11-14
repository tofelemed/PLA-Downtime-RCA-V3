import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { VerificationChecklistView } from '../api/master-data-types';
import { VERIFICATION_CHECKLISTS } from '../api/record-resource';
import { useRecordLookup } from '../api/use-record-queries';
import { RecordStatusBadge } from '../components/record-status-badge';

export interface ChecklistPickerProps {
  value: string[];
  onChange: (ids: string[]) => void;
  disabled: boolean;
}

const RETIRED_REASON = 'Retired checklists cannot stay on a template: untick it to save.';

interface OptionProps {
  checklist: VerificationChecklistView;
  checked: boolean;
  disabled: boolean;
  onToggle: (id: string, on: boolean) => void;
}

/** One checklist as a checkbox: its name, item count and, when retired, the neutral "Retired" badge. */
function ChecklistOption({ checklist, checked, disabled, onToggle }: OptionProps) {
  const { number } = useNumberFormat();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Checkbox id={`checklist-${checklist.id}`} checked={checked} onCheckedChange={(on) => onToggle(checklist.id, on === true)} disabled={disabled} />
      <Label htmlFor={`checklist-${checklist.id}`} className="font-normal">
        {checklist.name} <span className="text-muted-foreground">({number(checklist.items.length)} items)</span>
      </Label>
      {!checklist.isActive && <RecordStatusBadge retired />}
    </div>
  );
}

/**
 * The ticked checklists that are no longer active (page 54 ruling 18, W16): read by name from every checklist, so a
 * template that still names a retired one shows it, ticked, with the reason the save needs it unticked.
 */
function useRetiredTicked(value: readonly string[], active: readonly VerificationChecklistView[], activeLoaded: boolean) {
  const missing = activeLoaded ? value.filter((id) => !active.some((checklist) => checklist.id === id)) : [];
  const all = useRecordLookup<VerificationChecklistView>(VERIFICATION_CHECKLISTS, { status: 'all', sort: 'name' }, missing.length > 0);
  return all.items.filter((checklist) => missing.includes(checklist.id) && !checklist.isActive);
}

/** The plant's active verification checklists as checkboxes (every page loaded), and any retired one still ticked. */
export function ChecklistPicker({ value, onChange, disabled }: ChecklistPickerProps) {
  const checklists = useRecordLookup<VerificationChecklistView>(VERIFICATION_CHECKLISTS, { status: 'active', sort: 'name' });
  const retired = useRetiredTicked(value, checklists.items, checklists.complete);
  const toggle = (id: string, on: boolean) => onChange(on ? [...value, id] : value.filter((entry) => entry !== id));
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Verification checklists</legend>
      {checklists.isLoading && <p className="text-sm text-muted-foreground">Loading checklists…</p>}
      {!checklists.isLoading && checklists.items.length === 0 && retired.length === 0 && (
        <p className="text-sm text-muted-foreground">No active checklist yet. Add them under Verification checklists.</p>
      )}
      {checklists.items.map((checklist) => (
        <ChecklistOption key={checklist.id} checklist={checklist} checked={value.includes(checklist.id)} disabled={disabled} onToggle={toggle} />
      ))}
      {retired.map((checklist) => (
        <ChecklistOption key={checklist.id} checklist={checklist} checked={value.includes(checklist.id)} disabled={disabled} onToggle={toggle} />
      ))}
      {retired.some((checklist) => value.includes(checklist.id)) && (
        <p className="text-sm text-status-warning-fg" role="status" data-testid="retired-checklist-reason">
          {RETIRED_REASON}
        </p>
      )}
    </fieldset>
  );
}
