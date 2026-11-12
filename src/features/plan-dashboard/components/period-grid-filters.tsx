import type { GridWorkflowState, RevisionSelector } from '@/api/v2/types/period-overview';
import { Button } from '@/components/ui/button';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { dateToText } from '@/features/ux-kit/date-inputs/date-input-model';
import { useCalendarPreference } from '@/lib/dates';
import { WORKFLOW_LABELS } from '../model/display';
import { GRID_STATES, outsidePlanMessage, RESIDUAL_FILTERS, type GridParamKey, type GridParams } from '../model/period-grid-params';

export interface PeriodGridFiltersProps {
  params: GridParams;
  onParam: (key: GridParamKey, value: string) => void;
  view: RevisionSelector;
  onView: (view: RevisionSelector) => void;
  /** inclusive plant dates of the plan window */
  bounds: { min: string; max: string };
}

const SELECT = 'h-9 max-w-full rounded-md border border-input bg-background px-2 text-sm';

/**
 * Server filters of the period grid, in the page's band (page 9 ruling 8): workflow state, Unaccounted and shown
 * revision are named by their short options (screen readers by `aria-label`); "Go to date" (a plant date in the plan)
 * keeps its label. A fragment, so the fields sit in the band's row; the outside-plan notice is the band's last line.
 */
export function PeriodGridFilters({ params, onParam, view, onView, bounds }: PeriodGridFiltersProps) {
  const { calendar, digits } = useCalendarPreference();
  const outside = outsidePlanMessage(params.date, bounds, (date) => dateToText(date, calendar, digits));
  return (
    <>
      <select id="gridWorkflow" aria-label="Workflow state" className={SELECT} value={params.workflow} onChange={(e) => onParam('state', e.target.value as GridWorkflowState | '')}>
        <option value="">All workflow states</option>
        {GRID_STATES.map((s) => (
          <option key={s} value={s}>
            {WORKFLOW_LABELS[s]}
          </option>
        ))}
      </select>
      <select id="gridResidual" aria-label="Unaccounted" data-testid="grid-residual" className={SELECT} value={params.residual} onChange={(e) => onParam('residual', e.target.value)}>
        <option value="">All Unaccounted states</option>
        {Object.entries(RESIDUAL_FILTERS).map(([key, filter]) => (
          <option key={key} value={key}>
            {filter.label}
          </option>
        ))}
      </select>
      <select id="gridView" aria-label="Figures of" className={SELECT} value={view} onChange={(e) => onView(e.target.value as RevisionSelector)}>
        <option value="current">Current revision</option>
        <option value="approved">Approved revision only</option>
      </select>
      <div className="flex items-end gap-1 text-sm" data-testid="grid-go-to-date">
        <DateInput id="gridDate" label="Go to date" value={params.date} min={bounds.min || undefined} max={bounds.max || undefined} onChange={(date) => onParam('date', date)} />
        {params.date && (
          <Button type="button" variant="ghost" size="sm" data-testid="grid-date-clear" onClick={() => onParam('date', '')}>
            From plan start
          </Button>
        )}
      </div>
      {outside && (
        <p role="status" className="order-last basis-full text-xs text-muted-foreground" data-testid="grid-date-outside">
          {outside}
        </p>
      )}
    </>
  );
}
