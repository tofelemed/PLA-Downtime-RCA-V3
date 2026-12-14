import { useCallback } from 'react';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { useHeaderUnitSync } from '@/features/pla-analytics/hooks/use-header-unit-sync';
import { Section } from '@/features/ux-kit/page-layout';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { ANY } from '../model/action-queue-filters';
import { unitSummary } from '../model/list-band-summary';
import { TRIGGER_LABELS } from '../model/trigger-detail';
import { useUnitNames } from '../use-unit-names';
import { RecommendationQueue } from './recommendation-queue';

const TRIGGERS: readonly string[] = [ANY, ...Object.keys(TRIGGER_LABELS)];
const triggerWord = (trigger: string) => (trigger === ANY ? 'All triggers' : (TRIGGER_LABELS[trigger] ?? trigger));

/** `?tab=recommended&unitId=&trigger=`: the tab's filters in the address, so Back and a shared link keep them. */
function useRecommendedParams() {
  const [params, setParams] = useLatestSearchParams();
  const set = useCallback(
    (key: 'unitId' | 'trigger', value: string) =>
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.set('tab', 'recommended');
        if (value === ANY) next.delete(key);
        else next.set(key, value);
        return next;
      }, { replace: true }),
    [setParams],
  );
  return { unitId: params.get('unitId') || ANY, trigger: params.get('trigger') || ANY, set };
}

/**
 * The "Recommended" tab of `/rca` (owner P03 D1, D3, D15): the open recommendations in one card whose head holds Unit
 * (following the header unit live) and Trigger; the server filters both.
 */
export function RecommendedTab() {
  const { units, unitName } = useUnitNames();
  const { unitId, trigger, set } = useRecommendedParams();
  const onUnits = useCallback((unitIds: string[]) => set('unitId', unitIds[0] ?? ANY), [set]);
  useHeaderUnitSync(unitId !== ANY, onUnits);
  const filters = (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Recommendation filters" data-testid="recommendation-filters">
      <BandSelect id="recommendation-unit" label="Unit" value={unitId} options={[ANY, ...units.map((unit) => unit.id)]} labelOf={(id) => unitSummary(id, unitName)} onChange={(next) => set('unitId', next)} widthClass="w-auto" />
      <BandSelect id="recommendation-trigger" label="Trigger" value={trigger} options={TRIGGERS} labelOf={triggerWord} onChange={(next) => set('trigger', next)} widthClass="w-auto" />
    </div>
  );
  return (
    <Section framed title="Recommended investigations" filters={filters}>
      <RecommendationQueue unitId={unitId === ANY ? undefined : unitId} trigger={trigger === ANY ? undefined : trigger} />
    </Section>
  );
}
