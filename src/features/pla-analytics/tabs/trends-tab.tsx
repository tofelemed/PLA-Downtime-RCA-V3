import { useMemo } from 'react';
import { useProducts } from '@/api/v2/queries/profiles';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { useScopeDeclared } from '@/features/accounting-mode/use-scope-declared';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import type { AnalyticsScope } from '../model/analytics-scope';
import { resolveView, trendViewsFor } from '../model/view-modes';
import { ResidualTrendCard } from '../components/residual-trend-card';
import { OeeComparisonCard } from './oee-comparison-card';
import { OeeTrendCard } from './oee-trend-card';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

export interface TrendsTabProps { scope: AnalyticsScope; onChange: (patch: Partial<AnalyticsScope>) => void; }

/**
 * Trends: the view chosen in the row under the tabs (`?series=`), one card each. A declared unit's OEE views read its
 * declared production and say so in a badge in the card head (owner decisions 2026-12-12 and 13 Dec 2026).
 */
export function TrendsTab({ scope }: TrendsTabProps) {
  const [params] = useLatestSearchParams();
  const { declared: isDeclared } = useScopeDeclared(scope.unitIds);
  const view = resolveView(trendViewsFor(), params.get('series'));
  if (view === 'residual') return <ResidualTrendCard scope={scope} declared={isDeclared} />;
  if (view === 'units') return <UnitComparison scope={scope} />;
  if (view === 'products') return <ProductComparison scope={scope} />;
  return <OeeTrendCard scope={scope} />;
}

function UnitComparison({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  return <OeeComparisonCard scope={scope} group="unit" labelOf={(key) => env.unitName(key)} />;
}

function ProductComparison({ scope }: { scope: AnalyticsScope }) {
  const products = useProducts();
  const productName = useMemo(() => {
    const names = new Map(flattenPages(products.data?.pages).map((product) => [product.id, product.name]));
    return (key: string | null) => (key ? names.get(key) ?? 'Unknown product' : 'No product');
  }, [products.data]);
  return <OeeComparisonCard scope={scope} group="product" labelOf={productName} />;
}
