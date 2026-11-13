import { useLocation, useNavigate } from 'react-router-dom';
import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { usePeriodOptions, type PeriodOptionsScope } from '../hooks/use-period-options';
import { gridSearchOf } from '../model/period-exits';
import type { PeriodSection } from '../model/period-navigation';
import { periodListWindow, periodSwitchHref } from '../model/period-options';
import { PeriodNeighbourNav } from './period-neighbour-nav';

export interface PeriodSelectProps {
  planId: string;
  periodId: string;
  section: PeriodSection;
  /** the plan's unit and window; null while the plan loads or failed (no list, no steps yet) */
  scope: PeriodOptionsScope | null;
  timezone: string;
}

/** The shown period's label: its row in the list, else from the period record ("29 Oct · Day"); "Period" until known. */
function useCurrentLabel(periodId: string, options: ReturnType<typeof usePeriodOptions>): string {
  const detail = useProductionPeriod(periodId).data?.data;
  const listed = options.rows.find((row) => row.periodId === periodId);
  if (listed) return options.labelOf(listed);
  return detail ? options.labelOf({ localDate: detail.localDate, shiftName: detail.shiftName, isDayGrain: false }) : 'Period';
}

/**
 * The band's object selector (page 10 rulings 2, 3): the unit's periods in the plan, newest first, in a single-choice
 * search field that shows the period's label only (in full on hover); the rest load when the field is used. The list
 * and the steps read the plan window, or — while the shown period lies outside it — the unit's periods by date with no
 * plan bound (owner 10.10). Choosing keeps the section, every query parameter and the grid's filters; then ‹ newer and
 * › older.
 */
export function PeriodSelect({ planId, periodId, section, scope, timezone }: PeriodSelectProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const detail = useProductionPeriod(periodId).data?.data;
  // read once the period is known: the plan window, or no bound for a period outside it (owner 10.10)
  const listWindow = scope && detail ? { unitId: scope.unitId, ...periodListWindow(scope, detail) } : null;
  const options = usePeriodOptions(listWindow, timezone);
  const label = useCurrentLabel(periodId, options);
  const gridSearch = gridSearchOf(location.state);
  const choose = (next: string[]) => {
    if (next[0] && next[0] !== periodId) navigate(periodSwitchHref(planId, next[0], section, location.search), { state: gridSearch ? { gridSearch } : undefined });
  };
  return (
    <>
      <div className="min-w-0 max-w-full" onFocus={() => void options.loadAll()} onPointerDown={() => void options.loadAll()}>
        <ObjectSearchSelect mode="single" label="Period" allLabel={label} selectedLabel={label} options={options.options} selected={[periodId]} onChange={choose} testId="period-select" />
      </div>
      {listWindow && detail && <PeriodNeighbourNav planId={planId} period={{ periodId, unitId: detail.unitId, utcStart: detail.utcStart, utcEnd: detail.utcEnd }} plan={listWindow} section={section} search={location.search} />}
    </>
  );
}
