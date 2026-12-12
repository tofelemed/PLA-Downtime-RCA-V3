import type { GridWorkflowState, RevisionSelector } from '@/api/v2/types/period-overview';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { WORKFLOW_LABELS } from '../model/display';
import { ALL_RESIDUAL_STATES, ALL_WORKFLOW_STATES, VIEW_LABELS } from '../model/grid-filter-labels';
import { GRID_STATES, RESIDUAL_FILTERS, type GridParamKey, type GridParams } from '../model/period-grid-params';

export interface PeriodGridFiltersProps {
  params: GridParams;
  onParam: (key: GridParamKey, value: string) => void;
  view: RevisionSelector;
  onView: (view: RevisionSelector) => void;
  /** inclusive plant dates of the plan window */
  bounds: { min: string; max: string };
}

const SELECT = 'h-8 max-w-full rounded-md border border-input bg-background px-2 text-[13px] max-md:h-10';

/**
 * Server filters of the period grid, the band's second line (page 9 ruling 8, UI review 9.5): workflow state,
 * Unaccounted and shown revision are named by their short options (screen readers by `aria-label`); "Go to date" keeps
 * its label, set before the band's plant-date field (typed in the plant format, with its calendar; X1) so the line
 * keeps one height. A fragment, so the fields sit in the line's row.
 */
export function PeriodGridFilters({ params, onParam, view, onView, bounds }: PeriodGridFiltersProps) {
  return (
    <>
      <select id="gridWorkflow" aria-label="Workflow state" className={SELECT} value={params.workflow} onChange={(e) => onParam('state', e.target.value as GridWorkflowState | '')}>
        <option value="">{ALL_WORKFLOW_STATES}</option>
        {GRID_STATES.map((s) => (
          <option key={s} value={s}>
            {WORKFLOW_LABELS[s]}
          </option>
        ))}
      </select>
      <select id="gridResidual" aria-label="Unaccounted" data-testid="grid-residual" className={SELECT} value={params.residual} onChange={(e) => onParam('residual', e.target.value)}>
        <option value="">{ALL_RESIDUAL_STATES}</option>
        {Object.entries(RESIDUAL_FILTERS).map(([key, filter]) => (
          <option key={key} value={key}>
            {filter.label}
          </option>
        ))}
      </select>
      <select id="gridView" aria-label="Figures of" className={SELECT} value={view} onChange={(e) => onView(e.target.value as RevisionSelector)}>
        <option value="current">{VIEW_LABELS.current}</option>
        <option value="approved">{VIEW_LABELS.approved}</option>
      </select>
      <div className="flex items-center gap-2 text-sm" data-testid="grid-go-to-date">
        <Label htmlFor="gridDate" className="text-sm font-medium text-muted-foreground">
          Go to date
        </Label>
        <DateInput
          id="gridDate"
          label="Go to date"
          hideLabel
          compact
          textEntry
          calendarPicker={{ fallbackDate: bounds.min }}
          value={params.date}
          min={bounds.min || undefined}
          max={bounds.max || undefined}
          onChange={(date) => onParam('date', date)}
        />
        {params.date && (
          <Button type="button" variant="ghost" size="sm" data-testid="grid-date-clear" onClick={() => onParam('date', '')}>
            From plan start
          </Button>
        )}
      </div>
    </>
  );
}
