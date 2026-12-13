import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { ExceptionType } from '@/api/v2/types/reconciliation-exceptions';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { EXCEPTION_TYPE_LABELS, isExceptionType, typeLabel } from './exception-model';

export interface ExceptionFiltersProps {
  type: ExceptionType | null;
  unitId: string | null;
  onChange: (key: 'problem' | 'unit', value: string) => void;
}

const PROBLEMS: readonly string[] = ['', ...EXCEPTION_TYPE_LABELS.map(([value]) => value)];

/**
 * Unit and problem at the right of the Exceptions card head (owner 13 Dec 2026), as wide as their options, named by them ("All units", "All
 * problems"), labels for screen readers only; the server filters, the browser only passes the choice on.
 */
export function ExceptionFilters({ type, unitId, onChange }: ExceptionFiltersProps) {
  const units = flattenPages(useUnits().data?.pages);
  const names = new Map(units.map((unit) => [unit.id, unit.name]));
  const unitOptions = ['', ...units.map((unit) => unit.id)];
  if (unitId && !names.has(unitId)) unitOptions.push(unitId);
  return (
    <>
      <BandSelect id="exception-unit" label="Unit" value={unitId ?? ''} options={unitOptions} labelOf={(id) => (id ? (names.get(id) ?? 'Unit') : 'All units')} onChange={(value) => onChange('unit', value)} />
      <BandSelect id="exception-problem" label="Problem" value={type ?? ''} options={PROBLEMS} labelOf={(value) => (isExceptionType(value) ? typeLabel(value) : 'All problems')} onChange={(value) => onChange('problem', value)} />
    </>
  );
}
