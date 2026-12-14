import { useCallback } from 'react';
import { useRcaActions } from '@/api/v2/queries/rca-cases';
import type { RcaActionView } from '@/api/v2/types/rca';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

type Percent = ReturnType<typeof useNumberFormat>['percent'];

/** Why an action's verdict is "Not enough evidence yet", as the server reported it: the state-data coverage, else its first reason. */
function coverageReason(action: RcaActionView | undefined, percent: Percent): string | undefined {
  const effectiveness = action?.postAction?.effectiveness;
  const coverage = effectiveness?.coverage;
  if (coverage?.post != null) {
    return `State data covers ${percent(Number(coverage.post) * 100, 1)} of the window after the action (minimum ${percent(Number(coverage.minimum) * 100, 1)})`;
  }
  return effectiveness?.reasons[0];
}

/** The hover reason of each "Not verifiable yet" (owner P03 D14), by action id, from the actions the server sends. */
export function useCoverageReasons(rcaId: string): (actionId: string) => string | undefined {
  const actions = useRcaActions(rcaId);
  const { percent } = useNumberFormat();
  return useCallback((actionId: string) => coverageReason(actions.data?.find((action) => action.id === actionId), percent), [actions.data, percent]);
}
