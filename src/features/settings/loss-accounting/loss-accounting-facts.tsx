import { useMemo } from 'react';
import { useProducts } from '@/api/v2/queries/profiles';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { LossAccountingPolicyView } from '@/api/v2/types/loss-accounting';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { FactList, type Fact } from '../fact-list';
import { basisLabel, targetLabel } from './loss-accounting-model';

/** A configured tolerance keeps its precision (0.25 t, not 0.3 t): it is a setting, not a measured quantity. */
const TOLERANCE_DIGITS = 2;

/** The accounting product's name by id (the products list is cached by the query layer). */
function useProductName(): (id: string | null) => string | undefined {
  const products = useProducts();
  const pages = products.data?.pages;
  const byId = useMemo(() => new Map(flattenPages(pages).map((product) => [product.id, product.name])), [pages]);
  return (id) => (id ? byId.get(id) : undefined);
}

export interface LossAccountingFactsProps {
  policy: LossAccountingPolicyView;
  /** rows after the policy's own, in the same list (the version in force, UI review 62.4) */
  extra?: readonly Fact[];
  testId?: string;
}

/**
 * A loss accounting policy as a short list of facts in today's words (page 62 ruling 7): loss basis and, on a declared
 * plant, every setting an approver signs off (UI review 62.8, owner D28, as page 55.2 does for valuation): target,
 * accounting product, identity tolerance and stops cross-check. No accounting period or unit (P4): each unit's PLA
 * cadence says whether it is declared and how its periods are cut. Nothing is worked out here.
 */
export function LossAccountingFacts({ policy, extra = [], testId }: LossAccountingFactsProps) {
  const productName = useProductName();
  const { number } = useNumberFormat();
  const facts: Fact[] = [['Loss basis', basisLabel(policy)]];
  if (policy.lossBasis === 'declared') {
    facts.push(
      ['Target', targetLabel(policy)],
      ['Accounting product', productName(policy.accountingProductId) ?? 'Not set'],
      ['Identity tolerance (t)', number(policy.identityTolerance, TOLERANCE_DIGITS)],
      ['Stops cross-check', policy.stopsCrossCheck ? 'On' : 'Off'],
    );
  }
  return <FactList facts={[...facts, ...extra]} testId={testId} />;
}
