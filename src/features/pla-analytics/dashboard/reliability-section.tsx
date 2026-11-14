import { Section } from '@/features/ux-kit/page-layout';
import type { AnalyticsScope } from '../model/analytics-scope';
import type { DashboardNode } from '../model/dashboard-scope';
import { CardLink } from './card-link';
import { reliabilityHelp } from './dashboard-help';
import { useReliabilityLinks } from './reliability-links';
import { MtbfTrendChart } from './mtbf-trend-chart';
import { RcaTiles } from './rca-tiles';
import { TopAssetsTable } from './top-assets-table';

/** The RCA summary has no unit filter: said in words when the dashboard shows one unit or asset. */
export const RCA_PLANT_WIDE_NOTE = 'Investigation counts cover every unit of the plant.';

/**
 * Asset reliability (page 39 rulings 6, 7, 14, 20): investigation and action counts (each opening its list), MTBF and mean
 * active repair time by month for the selected node, and the most stopped assets.
 */
export function ReliabilitySection({ scope, node }: { scope: AnalyticsScope; node: DashboardNode }) {
  const links = useReliabilityLinks();
  const actions = links.length > 0 ? links.map((link) => <CardLink key={link.to} {...link} />) : undefined;
  return (
    <Section framed title="Asset reliability" actions={actions} help={reliabilityHelp()} className="overflow-x-clip">
      <div className="space-y-4" data-testid="dashboard-reliability">
        {(node.unitId || node.assetId) && (
          <p className="text-xs text-muted-foreground" data-testid="dashboard-rca-plant-note">
            {RCA_PLANT_WIDE_NOTE}
          </p>
        )}
        <RcaTiles />
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2fr_1fr]">
          <MtbfTrendChart scope={scope} node={node} />
          <TopAssetsTable scope={scope} />
        </div>
      </div>
    </Section>
  );
}
