import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';
import { resolveView } from '@/features/pla-analytics/model/view-modes';
import { causesViewsFor } from '../model/page-modes';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

export interface CausesMode {
  /** the view shown: the URL's `analysis` when the row offers it, else the plant's default (the row's first view) */
  mode: string;
  /** the plant declares its losses: Downtime reasons leads the row (ruling 2) */
  isDeclared: boolean;
  /** no `analysis` in the URL while the accounting mode loads: the page shows its skeleton and asks for nothing (ruling 3) */
  waiting: boolean;
}

/**
 * The view of Causes & Pareto (page 15 rulings 2, 3). A plant that declares its losses has no lost production on its
 * stops, so without a choice in the URL it opens on the downtime reasons; until the mode is known nothing is shown.
 */
export function useCausesMode(unitId?: string): CausesMode {
  const [params] = useLatestSearchParams();
  const { isDeclared, isLoading } = useLossAccountingMode(unitId);
  return { mode: resolveView(causesViewsFor(isDeclared), params.get('analysis')), isDeclared, waiting: isLoading && !params.has('analysis') };
}
