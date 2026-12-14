import { Label } from '@/components/ui/label';
import type { ViewMode } from '../model/view-modes';
import { FIELD_CLASS, useSelectClass } from './filter-classes';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

export interface ModeFieldProps {
  param: string;
  label: string;
  options: readonly ViewMode[];
}

/**
 * What a PLA page shows, as a filter-bar field (label above, h-9): the URL keeps the choice for Back and
 * shared links; the first option is the default and leaves the parameter out.
 */
export function ModeField({ param, label, options }: ModeFieldProps) {
  const selectClass = useSelectClass();
  const [params, setParams] = useLatestSearchParams();
  const value = options.find((option) => option.value === params.get(param))?.value ?? options[0].value;
  const choose = (next: string) =>
    setParams((current) => {
      const copy = new URLSearchParams(current);
      if (next === options[0].value) copy.delete(param);
      else copy.set(param, next);
      return copy;
    });
  return (
    <div className={FIELD_CLASS}>
      <Label htmlFor={`analysis-${param}`}>{label}</Label>
      <select id={`analysis-${param}`} value={value} className={selectClass} onChange={(event) => choose(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
