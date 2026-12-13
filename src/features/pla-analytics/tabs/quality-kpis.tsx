import type { ActualsQualityView } from '@/api/v2/types/pla-analytics';
import { formatRatio } from '@/features/downtime-analysis/model/kpi-display';
import { KpiCard, KpiCardGrid } from '@/features/ux-kit/kpi-card';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { EntityIcon, StatusIcon } from '@/lib/icons';
import type { AnalyticsScope } from '../model/analytics-scope';
import { dispositionsLink } from '../model/links';
import { QUALITY_KPI_CAPTIONS as CAPTIONS } from '../model/reconciliation-kpis';

/**
 * The quality view's KPI row (owner P01: label, icon and value; the meaning on hover): the server's period and product
 * part counts and the lowest coverage, nothing computed here. Each card opens every period's Actuals & quality, where
 * each product part's state, coverage and quantities are listed (page 6 ruling 16).
 */
export function QualityKpis({ scope, data }: { scope: AnalyticsScope; data: ActualsQualityView }) {
  const { number, digits } = useNumberFormat();
  const to = dispositionsLink(scope);
  return (
    <KpiCardGrid columns={4} testId="quality-kpis">
      <KpiCard label="Periods" value={number(data.periods)} to={to} icon={EntityIcon.periodAccounting} caption={CAPTIONS.periods} testId="quality-kpi-periods" />
      <KpiCard
        label="Periods without actuals"
        value={number(data.periodsWithoutActuals)}
        to={to}
        icon={StatusIcon.warning}
        iconTone="warning"
        caption={CAPTIONS.withoutActuals}
        testId="quality-kpi-without-actuals"
      />
      <KpiCard label="Product parts" value={number(data.slices)} to={to} icon={EntityIcon.product} caption={CAPTIONS.slices} testId="quality-kpi-slices" />
      <KpiCard
        label="Lowest coverage"
        value={data.lowestCoverage === null ? null : formatRatio(data.lowestCoverage, 0, digits)}
        to={to}
        icon={EntityIcon.dataSource}
        iconTone="info"
        caption={CAPTIONS.lowest}
        testId="quality-kpi-lowest"
      />
    </KpiCardGrid>
  );
}
