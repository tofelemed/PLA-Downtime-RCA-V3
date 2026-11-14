import type { ReconciliationTrendBucketView } from '@/api/v2/types/pla-analytics';
import { formatRatioPercent } from '@/features/plan-dashboard/model/display';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useCalendarPreference } from '@/lib/dates';
import type { AnalyticsScope } from '../model/analytics-scope';
import { planTileDrill } from './dashboard-drills';
import { KpiTile, KpiTileRow } from './kpi-tile';
import { PLAN_TILES } from './plan-tile-model';

/**
 * The notes under Not explained by a cause (page 39 rulings 12, 21): its share of plan and of below plan, and the danger
 * badge "Above target" when the server flags it above the tolerance policies' improvement target.
 */
function UnexplainedNotes({ total }: { total: ReconciliationTrendBucketView }) {
  const { digits } = useCalendarPreference();
  return (
    <div className="space-y-0.5" data-testid="plan-unexplained-notes">
      <p data-testid="plan-unexplained-of-plan">{formatRatioPercent(total.unexplainedOfPlan, digits)} of plan</p>
      <p data-testid="plan-unexplained-of-shortfall">{formatRatioPercent(total.unexplainedOfShortfall, digits)} of below plan</p>
      {total.unexplainedAboveTarget === true && (
        <StatusBadge tone="danger" icon={toneIcon('danger')} data-testid="plan-above-target">
          Above target
        </StatusBadge>
      )}
    </div>
  );
}

/** Plan · Actual · Below plan · Explained by causes · Not explained by a cause, each drilling to its rows (ruling 8). */
export function PlanTiles({ scope, total }: { scope: AnalyticsScope; total: ReconciliationTrendBucketView }) {
  return (
    <KpiTileRow>
      {PLAN_TILES.map((def) => (
        <KpiTile
          key={def.id}
          spec={{ title: def.title }}
          value={
            <span data-testid="plan-tile-value">
              <Quantity value={total[def.id]} uom={total.uom} />
            </span>
          }
          caption={def.id === 'unexplained' ? <UnexplainedNotes total={total} /> : undefined}
          drill={planTileDrill(scope, def.id)}
          stacked
          testId={`dashboard-plan-${def.id}-tile`}
        />
      ))}
    </KpiTileRow>
  );
}
