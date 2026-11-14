import { useMemo } from 'react';
import { useProducts } from '@/api/v2/queries/profiles';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { LossAccountingPolicyView } from '@/api/v2/types/loss-accounting';
import { basisLabel, periodLabel, targetLabel } from './loss-accounting-model';
import { useUnitNames } from './use-unit-names';

/** The accounting product's name by id (the products list is cached by the query layer). */
function useProductName(): (id: string | null) => string | undefined {
  const products = useProducts();
  const pages = products.data?.pages;
  const byId = useMemo(() => new Map(flattenPages(pages).map((product) => [product.id, product.name])), [pages]);
  return (id) => (id ? byId.get(id) : undefined);
}

/**
 * A loss accounting policy as a short list of facts in today's words (page 62 ruling 7): accounting period, loss basis
 * and, on a declared plant, target, accounting unit and accounting product. Nothing is worked out here.
 */
export function LossAccountingFacts({ policy, testId }: { policy: LossAccountingPolicyView; testId?: string }) {
  const unitName = useUnitNames();
  const productName = useProductName();
  const facts: Array<[string, string]> = [
    ['Accounting period', periodLabel(policy)],
    ['Loss basis', basisLabel(policy)],
  ];
  if (policy.lossBasis === 'declared') {
    facts.push(['Target', targetLabel(policy)], ['Accounting unit', unitName(policy.accountingUnitId) ?? 'Not set'], ['Accounting product', productName(policy.accountingProductId) ?? 'Not set']);
  }
  return (
    <dl className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-[10rem_1fr]" data-testid={testId}>
      {facts.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-muted-foreground">{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
