import { useSelectClass } from '@/features/pla-analytics/components/filter-classes';
import { cn } from '@/lib/utils';
import type { OpenFilter } from '../model/event-filters';

const OPTIONS: ReadonlyArray<{ value: OpenFilter; label: string }> = [
  { value: 'any', label: 'Ongoing and ended' },
  { value: 'open', label: 'Ongoing only' },
  { value: 'closed', label: 'Ended only' },
];

const isOpenFilter = (value: string): value is OpenFilter => OPTIONS.some((option) => option.value === value);

/** Ongoing / ended filter of the event list, named by its options ("Ongoing and ended"; page 29 ruling 3). */
export function OpenSelect({ value, onChange }: { value: OpenFilter; onChange: (value: OpenFilter) => void }) {
  const selectClass = useSelectClass();
  return (
    <select
      id="filter-open"
      data-testid="filter-open"
      aria-label="Ongoing or ended"
      className={cn(selectClass, 'w-auto')}
      value={value}
      onChange={(event) => {
        if (isOpenFilter(event.target.value)) onChange(event.target.value);
      }}
    >
      {OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
