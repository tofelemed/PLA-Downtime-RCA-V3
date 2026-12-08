import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { Section } from '@/features/ux-kit/page-layout';
import { ANY } from '../model/action-queue-filters';
import { unitSummary } from '../model/list-band-summary';
import { recommendedHelp } from '../model/list-help';
import { ListBandEnd } from '../pages/list-band-end';
import { useUnitNames } from '../use-unit-names';
import { RecommendationQueue } from './recommendation-queue';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

const TAB = 'recommended';

/**
 * The "Recommended" tab of `/rca` (page 18 ruling 5): open recommendations, optionally for one unit, filtered by the
 * server. The unit is kept in the URL (`?tab=recommended&unitId=`), so Back and a shared link keep it.
 */
export function RecommendedTab() {
  const { units, unitName } = useUnitNames();
  const [params, setParams] = useLatestSearchParams();
  const unitId = params.get('unitId') || ANY;
  const setUnit = (next: string) => setParams(next === ANY ? { tab: TAB } : { tab: TAB, unitId: next }, { replace: true });
  return (
    <div className="space-y-6">
      <PageBand label="Recommendation filters" testId="recommendation-filters" summary={unitSummary(unitId, unitName)} end={<ListBandEnd />}>
        <BandSelect id="recommendation-unit" label="Unit" value={unitId} options={[ANY, ...units.map((unit) => unit.id)]} labelOf={(id) => unitSummary(id, unitName)} onChange={setUnit} widthClass="sm:w-44" />
      </PageBand>
      <Section framed titleHidden title="Recommended investigations" help={recommendedHelp()}>
        <RecommendationQueue unitId={unitId === ANY ? undefined : unitId} />
      </Section>
    </div>
  );
}
