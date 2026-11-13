import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { usePlanListValues } from '../hooks/use-plan-list-values';
import { useSearchParam } from '../hooks/use-unit-param';
import { ALL_UNITS, bandSummary, PLAN_STATE_OPTIONS, planListQuery, planStateLabel } from '../model/plan-list-filters';

const STATE_OPTIONS = ['', ...PLAN_STATE_OPTIONS] as const;

/**
 * The plans list's band (page 33 rulings 2–4): the unit, then the latest version's state, unlabelled and named by their
 * options; below 640 px one button reading "All units · All version states" (or the chosen names) opens them in a sheet.
 */
export function PlansBand({ refs }: { refs: PlanningRefs }) {
  const [, setUnitId] = useSearchParam('unitId');
  const [, setState] = useSearchParam('state');
  const values = usePlanListValues();
  const query = planListQuery(values);
  const loaded = refs.unitOptions.map((option) => option.value);
  // a unit from the address stays chosen while the units load
  const unitIds = ['', ...loaded, ...(query.unitId && !loaded.includes(query.unitId) ? [query.unitId] : [])];
  const unitLabel = (id: string) => (id ? refs.unitName(id) : ALL_UNITS);
  return (
    <PageBand label="Plans scope" summary={bandSummary(values, query.unitId ? refs.unitName(query.unitId) : null)}>
      <BandSelect id="planUnitFilter" label="Unit" value={query.unitId} options={unitIds} labelOf={unitLabel} onChange={setUnitId} widthClass="sm:w-56" />
      <BandSelect id="planStateFilter" label="Current version" value={query.state} options={STATE_OPTIONS} labelOf={planStateLabel} onChange={setState} widthClass="sm:w-56" />
    </PageBand>
  );
}
