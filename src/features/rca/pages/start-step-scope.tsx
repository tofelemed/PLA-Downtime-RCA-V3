import { RCA_CONSEQUENCE_CLASSES } from '@/api/v2/types/rca-workflow';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import { DatePickerField } from '@/features/ux-kit/date-inputs';
import { IconButton } from '@/features/ux-kit/icon-button';
import { RCA_CONSEQUENCE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { ActionIcon } from '@/lib/icons';
import { OptionalPrioritySelect } from '../cases/status-fields';
import { UnitSelect } from '../cases/unit-select';
import { TemplateSelect } from './template-select';
import type { StartFormState } from './use-start-form';

const UNCLASSIFIED = 'unclassified';
/** The class's meaning, on hover of its label (owner P03 §5: the hint line under the field goes). */
const CONSEQUENCE_MEANING = 'Actual or potential consequence; sets the methods and team the investigation needs.';

/** CA7 consequence class, "Not classified" until chosen. */
function ConsequenceField({ state }: { state: StartFormState }) {
  const value = state.form.consequenceClass ?? UNCLASSIFIED;
  return (
    <div className="space-y-1">
      <Label htmlFor="case-consequence" title={CONSEQUENCE_MEANING}>
        Consequence class
      </Label>
      <Select value={value} onValueChange={(next) => state.edit({ consequenceClass: RCA_CONSEQUENCE_CLASSES.find((option) => option === next) ?? null })}>
        <SelectTrigger id="case-consequence" aria-label="Consequence class" title={CONSEQUENCE_MEANING}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={UNCLASSIFIED}>Not classified</SelectItem>
          {RCA_CONSEQUENCE_CLASSES.map((option) => (
            <SelectItem key={option} value={option}>
              {RCA_CONSEQUENCE_LABELS[option] ?? option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** Target close, picked from the calendar only (owner 13 Dec 2026), with a way to take it back out. */
function TargetCloseField({ state }: { state: StartFormState }) {
  const value = state.form.targetCloseDate;
  return (
    <div className="space-y-1">
      <span className="block text-sm font-medium leading-none">Target close date</span>
      <div className="flex items-center gap-1">
        <DatePickerField label="Target close date" value={value} onChange={(targetCloseDate) => state.edit({ targetCloseDate })} testId="case-target" />
        {value && <IconButton icon={ActionIcon.remove} label="Clear the target close date" onClick={() => state.edit({ targetCloseDate: '' })} />}
      </div>
    </div>
  );
}

/**
 * Step Scope (owner P03 D10, D11): the unit (standalone only: an event fixes it), consequence class, priority — "Not set"
 * until chosen —, target close and template.
 */
export function ScopeStep({ state, unitLocked }: { state: StartFormState; unitLocked: boolean }) {
  const { form, edit } = state;
  return (
    <div className="grid gap-3 sm:grid-cols-2" data-testid="start-scope">
      {!unitLocked && <UnitSelect id="case-unit" value={form.unitId} onChange={(unitId) => edit({ unitId })} />}
      <ConsequenceField state={state} />
      <OptionalPrioritySelect id="case-priority" value={form.priority} unsetAllowed onChange={(priority) => edit({ priority })} />
      <TargetCloseField state={state} />
      <TemplateSelect value={form.templateId} onChange={(templateId) => edit({ templateId })} />
    </div>
  );
}
