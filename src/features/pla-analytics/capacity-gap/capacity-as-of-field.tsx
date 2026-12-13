import { DatePickerField } from '@/features/ux-kit/date-inputs';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { utcToPlantLocal } from '@/lib/dates';
import { ActionIcon } from '@/lib/icons';
import { useCapacityFilters } from './use-capacity-filters';

/**
 * The Capacity gap's own header filter (owner 13 Dec 2026: filters top right): the plant date the approved rates are read
 * at, picked from a calendar only; "As of now" until one is picked, then "As of <date>" with × back to now. The page reads
 * master data, so the header window, ledger and revision do not apply to it.
 */
export function CapacityAsOfField() {
  const env = useEventHubEnv();
  const [{ asOf }, setFilters] = useCapacityFilters();
  const today = utcToPlantLocal(new Date().toISOString(), env.timezone).slice(0, 10);
  return (
    <span className="inline-flex items-center gap-1.5" data-testid="capacity-as-of">
      {asOf && <span className="text-[13px] text-muted-foreground">As of</span>}
      <DatePickerField label={asOf ? 'As of' : 'As of now'} value={asOf} fallbackDate={today} onChange={(next) => setFilters({ asOf: next })} testId="capacity-as-of-date" />
      {asOf && (
        <button
          type="button"
          onClick={() => setFilters({ asOf: '' })}
          className="inline-grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="As of now"
          title="Back to now"
          data-testid="capacity-as-of-clear"
        >
          <ActionIcon.close className="h-3.5 w-3.5" aria-hidden />
        </button>
      )}
    </span>
  );
}
