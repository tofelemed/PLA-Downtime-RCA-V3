import { ToggleGroup, ToggleGroupItem } from '@/features/ux-kit/controls/toggle-group';

export interface RankToggleProps<T extends string> {
  value: T;
  /** the ranking measures in order, each named in words */
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

/**
 * "Rank by" in the card head (ruling S5): a segmented toggle of the ranking measures, as page 15's Duration ·
 * Frequency; it orders the card's rows, so it sits with them. The values stay the URL's.
 */
export function RankToggle<T extends string>({ value, options, onChange }: RankToggleProps<T>) {
  return (
    // three long measures wrap at 390 px rather than push the page sideways (ruling S11)
    <ToggleGroup type="single" size="sm" value={value} onValueChange={(next) => next && onChange(next as T)} aria-label="Rank by" className="flex-wrap justify-start">
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
